"""
Processing utilities for Picture of the Day
"""
import re
import os
import time
import requests
from io import BytesIO
from PIL import Image
from django.conf import settings
from openai import OpenAI, RateLimitError
from .utils import strip_bracketed_text


class ImageProcessor:
    """Handles image downloading, storage, and size calculation"""
    
    @staticmethod
    def get_image_metadata(url):
        """
        Get image metadata (width, height, size) from full resolution image URL
        
        Downloads the image to get dimensions, but doesn't save it.
        Uses Content-Length header for size if available, otherwise uses downloaded size.
        
        Returns:
            tuple: (width: int, height: int, size_bytes: int) or (None, None, None) on error
        """
        try:
            # Wikipedia and some sites require User-Agent header
            headers = {
                'User-Agent': 'PictureOfTheDay/1.0 (https://github.com/orsenthil/picture)'
            }
            # Download image to get dimensions (we need the image data for PIL)
            response = requests.get(url, headers=headers, timeout=60, stream=True)  # Increased timeout for large images
            response.raise_for_status()
            
            # Get size from Content-Length header if available
            if 'Content-Length' in response.headers:
                size_bytes = int(response.headers['Content-Length'])
            else:
                size_bytes = None
            
            # Download image data to get dimensions
            image_data = response.content
            
            # If we didn't get size from header, use downloaded size
            if size_bytes is None:
                size_bytes = len(image_data)
            
            # Get image dimensions using PIL
            try:
                img = Image.open(BytesIO(image_data))
                width, height = img.size
                # Verify image is valid
                img.verify()
            except Exception as img_error:
                # If PIL can't read it, try to get dimensions from EXIF or other methods
                # For now, return None for dimensions but keep size if we have it
                width, height = None, None
                # If we can't get dimensions, we still want to return size if available
                if size_bytes:
                    # Try one more time with a fresh image object (verify() consumes the data)
                    try:
                        img = Image.open(BytesIO(image_data))
                        width, height = img.size
                    except:
                        pass
            
            return width, height, size_bytes
            
        except requests.exceptions.RequestException as e:
            # Network error
            return None, None, None
        except Exception as e:
            # Other errors
            return None, None, None
    
    @staticmethod
    def download_image(url, save_path=None):
        """
        Download image from URL and optionally save to local path
        
        Returns:
            tuple: (image_data: bytes, width: int, height: int, size_bytes: int)
        """
        response = requests.get(url, timeout=30, stream=True)
        response.raise_for_status()
        
        image_data = response.content
        size_bytes = len(image_data)
        
        # Get image dimensions
        try:
            img = Image.open(BytesIO(image_data))
            width, height = img.size
        except Exception as e:
            # If we can't read the image, return None for dimensions
            width, height = None, None
        
        # Save to local path if provided
        if save_path:
            os.makedirs(os.path.dirname(save_path), exist_ok=True)
            with open(save_path, 'wb') as f:
                f.write(image_data)
        
        return image_data, width, height, size_bytes
    
    @staticmethod
    def get_image_path(source, date, filename=None):
        """
        Generate local path for storing image
        
        Args:
            source: Picture source (e.g., 'apod', 'wikipedia_pod')
            date: Date object
            filename: Optional filename, otherwise generated from date
        
        Returns:
            str: Path relative to MEDIA_ROOT
        """
        if filename is None:
            filename = f"{date.strftime('%Y-%m-%d')}.jpg"
        
        return os.path.join('pictures', source, date.strftime('%Y'), date.strftime('%m'), filename)


class TextProcessor:
    """Handles text processing with OpenRouter"""

    # The free auto-routed model reasons before answering, and that hidden reasoning counts
    # against max_tokens. It scales with the description: ~500 tokens for a short one, 800-900
    # for a long APOD explanation (with default effort), so a small limit stops it mid-reasoning
    # with no content (finish_reason=length). Ask for low reasoning effort and leave a lot of room.
    MAX_TOKENS = 4000
    REASONING = {"reasoning": {"effort": "low"}}

    # Captions name a place as well as the subject, so they need a little more room than a
    # bare 10-word phrase. The prompt asks for PROMPT_WORDS; MAX_WORDS is the hard cut-off for
    # a model that runs slightly over (cutting at 10 would chop the place off the end).
    PROMPT_WORDS = 12
    MAX_WORDS = 14

    def __init__(self, api_key=None):
        self.client = OpenAI(api_key=api_key or settings.OPENROUTER_API_KEY,
                             base_url='https://openrouter.ai/api/v1')

    def process_picture_description(self, original_text, context="general", title=None):
        """
        Process a picture description into a short, high-quality phrase
        describing what the picture shows and, when it helps, where it is.

        This is the single unified processing function used for all picture
        sources. It is meant for dashboard display, so it deliberately avoids
        Wikipedia links or lengthy summaries - just a punchy phrase such as
        "Vibrant auroras dancing above Kirkjufell mountain, Iceland".

        Args:
            original_text: Original description text from the picture source
            context: Context for processing (e.g., 'astronomy', 'general')
            title: Optional picture title, extra evidence for the subject and place

        Returns:
            str: A phrase describing the picture and its place, at most MAX_WORDS words
        """
        context_guidance = {
            'astronomy': ("Focus on the most striking astronomical object or phenomenon shown. "
                          "For context, say which constellation, galaxy or larger structure it "
                          "belongs to, or where on Earth it was photographed, when the text says so."),
            'general': ("Focus on the most striking subject or scene shown, and say where it is "
                        "so a reader can place it."),
        }
        guidance = context_guidance.get(context, context_guidance['general'])

        cleaned_text = strip_bracketed_text(original_text)
        title_line = f"Title: {title}\n" if title else ""

        prompt = f"""Read the following picture description and write a single high-quality phrase, maximum {self.PROMPT_WORDS} words, that describes what the picture shows and gives relatable context.

{guidance}

Rules:
- Maximum {self.PROMPT_WORDS} words
- Add the place as higher-level context: the country (e.g. "Iceland"), or the region, state or continent when the country alone is unclear. Use the form "<what the picture shows>, <place>"
- Only use a place that the description or title states, or the well-known country of a famous landmark. Never guess; if the place is unknown, leave it out
- Name the place once, keep it short, and do not repeat it
- No links, no citations, no Wikipedia references
- No text in parentheses or brackets (e.g. no copyright or photo credits)
- No trailing period
- Plain text only, no preamble or explanation

Examples:
- Vibrant auroras dancing above Kirkjufell mountain, Iceland
- Christmas market in the Ravenna Gorge, Black Forest, Germany
- Spiral galaxy glowing with young blue stars in Ursa Major

{title_line}Original description:
{cleaned_text}

Return ONLY the phrase:"""

        max_attempts = 4
        delay = 5
        result = None
        reason = 'no response'
        for attempt in range(1, max_attempts + 1):
            try:
                response = self.client.chat.completions.create(
                    model="openrouter/free",
                    messages=[
                        {"role": "system", "content": "You are an expert at distilling text into short, high-quality descriptive phrases."},
                        {"role": "user", "content": prompt}
                    ],
                    temperature=0.7,
                    max_tokens=self.MAX_TOKENS,
                    extra_body=self.REASONING
                )
                choice = response.choices[0]
                content = choice.message.content
                candidate = self._clean_candidate(content) if content else None
                if candidate and self._is_valid_caption(candidate):
                    result = candidate
                    break
                if not content:
                    reason = f'empty reply (finish_reason={choice.finish_reason})'
                else:
                    reason = f'reply rejected as not a caption: {candidate[:60]!r}'
            except RateLimitError as e:
                reason = f'rate limited: {e}'
                if 'per-day' in str(e):
                    # A daily quota will not clear in a few seconds, so do not retry
                    raise ValueError(f'OpenRouter daily free limit reached: {e}') from e

            if attempt == max_attempts:
                raise ValueError(
                    f"OpenRouter returned no usable caption after {max_attempts} attempts "
                    f"({reason}) for description: {original_text[:80]!r}..."
                )
            time.sleep(delay)
            delay *= 2

        result = strip_bracketed_text(result)
        return self._enforce_word_limit(result, max_words=self.MAX_WORDS)

    @staticmethod
    def _clean_candidate(content):
        """Strip markdown code fences and surrounding quotes from a raw model response."""
        result = content.strip()
        result = re.sub(r'^```\w*\n', '', result)
        result = re.sub(r'\n```$', '', result)
        result = result.strip().strip('"').strip("'").strip()
        return result

    # Free-tier auto-routed models occasionally leak chain-of-thought
    # reasoning into the regular content field instead of a caption.
    _REASONING_LEAK_PATTERN = re.compile(
        r'^(we need|here\'?s|let\'?s|let me|i need|the user|first,|step \d|okay|sure|'
        r'analyz|input:|thinking process)',
        re.IGNORECASE
    )

    @classmethod
    def _is_valid_caption(cls, text):
        """
        Reject responses that look like leaked reasoning/instructions rather
        than an actual descriptive caption.
        """
        if not text:
            return False
        if cls._REASONING_LEAK_PATTERN.match(text):
            return False
        # Numbered-list / markdown structure ("1. **Analyze...") is a reasoning artifact
        if re.search(r'\d+\.\s*\*\*', text) or re.search(r'^\d+[.)]\s', text):
            return False
        return True

    @staticmethod
    def _enforce_word_limit(text, max_words=10):
        """Truncate text to at most max_words words."""
        if not text:
            return text

        words = text.split()
        if len(words) > max_words:
            text = ' '.join(words[:max_words])

        return text.rstrip('.')

