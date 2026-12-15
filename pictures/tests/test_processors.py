"""
Unit tests for TextProcessor (OpenRouter caption generation). No network access.
"""
from unittest.mock import MagicMock, patch

from django.test import SimpleTestCase
from openai import RateLimitError

from pictures.processors import TextProcessor


def make_response(content, finish_reason='stop'):
    response = MagicMock()
    response.choices = [MagicMock(finish_reason=finish_reason)]
    response.choices[0].message.content = content
    return response


def rate_limit_error(message):
    return RateLimitError(message, response=MagicMock(status_code=429), body=None)


@patch('pictures.processors.time.sleep')
class TextProcessorTest(SimpleTestCase):
    def setUp(self):
        self.processor = TextProcessor(api_key='test-key')
        self.create = MagicMock()
        self.processor.client = MagicMock()
        self.processor.client.chat.completions.create = self.create

    def test_returns_clean_caption(self, _sleep):
        self.create.return_value = make_response('"Poinsettia plant in bloom."')
        self.assertEqual(self.processor.process_picture_description('Poinsettia plant (© Getty)'),
                         'Poinsettia plant in bloom')

    def test_token_limit_leaves_room_for_reasoning(self, _sleep):
        """The free model reasons before answering (800-900 tokens for a long APOD text);
        a small max_tokens gives no caption. Reasoning effort is also kept low."""
        self.create.return_value = make_response('A caption')
        self.processor.process_picture_description('Anything')
        kwargs = self.create.call_args.kwargs
        self.assertGreaterEqual(kwargs['max_tokens'], 2000)
        self.assertEqual(kwargs['extra_body'], {'reasoning': {'effort': 'low'}})

    def test_retries_after_empty_reply(self, _sleep):
        self.create.side_effect = [make_response(None, 'length'), make_response('A caption')]
        self.assertEqual(self.processor.process_picture_description('Anything'), 'A caption')
        self.assertEqual(self.create.call_count, 2)

    def test_error_explains_why_no_caption(self, _sleep):
        self.create.return_value = make_response(None, 'length')
        with self.assertRaises(ValueError) as ctx:
            self.processor.process_picture_description('Anything')
        self.assertIn('finish_reason=length', str(ctx.exception))
        self.assertEqual(self.create.call_count, 4)

    def test_daily_rate_limit_fails_fast(self, _sleep):
        self.create.side_effect = rate_limit_error('Rate limit exceeded: free-models-per-day')
        with self.assertRaises(ValueError) as ctx:
            self.processor.process_picture_description('Anything')
        self.assertIn('daily free limit', str(ctx.exception))
        self.assertEqual(self.create.call_count, 1)

    def test_other_rate_limit_is_retried(self, _sleep):
        self.create.side_effect = [rate_limit_error('Too many requests'), make_response('A caption')]
        self.assertEqual(self.processor.process_picture_description('Anything'), 'A caption')

    def test_leaked_reasoning_is_rejected(self, _sleep):
        self.create.side_effect = [make_response('We need to describe the picture'),
                                   make_response('A caption')]
        self.assertEqual(self.processor.process_picture_description('Anything'), 'A caption')


class CaptionContextTest(SimpleTestCase):
    """The caption should name the place (country or higher-level context) when it is known."""

    def setUp(self):
        self.processor = TextProcessor(api_key='test-key')
        self.create = MagicMock(return_value=make_response('A caption, Iceland'))
        self.processor.client = MagicMock()
        self.processor.client.chat.completions.create = self.create

    def prompt(self):
        return self.create.call_args.kwargs['messages'][1]['content']

    def test_prompt_asks_for_country_or_higher_level_place(self):
        self.processor.process_picture_description('Aurora over Kirkjufell mountain', 'general')
        prompt = self.prompt()
        self.assertIn('country', prompt)
        self.assertIn('Never guess', prompt)
        self.assertIn('Kirkjufell mountain, Iceland', prompt)  # the example in the prompt

    def test_prompt_includes_title_when_given(self):
        self.processor.process_picture_description('Aurora over a mountain', title='Dancing lights')
        self.assertIn('Title: Dancing lights', self.prompt())

    def test_prompt_has_no_title_line_without_title(self):
        self.processor.process_picture_description('Aurora over a mountain')
        self.assertNotIn('Title:', self.prompt())

    def test_astronomy_prompt_asks_for_constellation_or_structure(self):
        self.processor.process_picture_description('A spiral galaxy', 'astronomy')
        self.assertIn('constellation', self.prompt())

    def test_credits_in_brackets_are_not_sent(self):
        self.processor.process_picture_description('Aurora, Iceland (© Jane Doe/Getty Images)')
        self.assertNotIn('Getty', self.prompt())

    def test_place_at_the_end_is_not_truncated(self):
        # 12 words ending in the country: the old 10-word cut-off would have dropped "Iceland"
        caption = 'Vibrant green auroras dancing above the snowy Kirkjufell mountain near Grundarfjordur, Iceland'
        self.create.return_value = make_response(caption)
        result = self.processor.process_picture_description('x')
        self.assertTrue(result.endswith('Iceland'))

    def test_overlong_caption_is_still_capped(self):
        self.create.return_value = make_response(' '.join(['word'] * 30))
        self.assertEqual(len(self.processor.process_picture_description('x').split()),
                         TextProcessor.MAX_WORDS)
