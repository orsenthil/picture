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
        """The free model spends ~400-500 tokens reasoning; a small max_tokens gives no caption."""
        self.create.return_value = make_response('A caption')
        self.processor.process_picture_description('Anything')
        self.assertGreaterEqual(self.create.call_args.kwargs['max_tokens'], 500)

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
