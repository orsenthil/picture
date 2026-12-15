"""
Utility functions for the pictures app
"""
import html
import re


def sanitize_html_entities(text):
    """
    Sanitize HTML entities in text by decoding them to their actual characters.
    
    Uses Python's standard library html.unescape() to properly decode all HTML entities
    like &nbsp; to space, &amp; to &, &lt; to <, &gt; to >, etc.
    
    Also normalizes non-breaking spaces (U+00A0) to regular spaces for consistency.
    
    Args:
        text: String that may contain HTML entities
        
    Returns:
        String with HTML entities decoded to their actual characters
    """
    if not text:
        return text
    
    # Use standard library html.unescape() to decode all HTML entities
    # This properly handles &nbsp;, &amp;, &lt;, &gt;, &quot;, &#1234;, etc.
    sanitized = html.unescape(text)
    
    # Normalize non-breaking spaces (U+00A0) to regular spaces
    # html.unescape converts &nbsp; to \xa0 (non-breaking space), convert to regular space
    sanitized = sanitized.replace('\xa0', ' ')
    
    return sanitized



_BRACKETED_PATTERN = re.compile(r'\s*(?:\([^()]*\)|\[[^\[\]]*\])')


def strip_bracketed_text(text):
    """
    Remove parenthesised/bracketed segments such as "(© Getty Images)".

    These are usually credits or copyright notes that add nothing to a short
    caption and only take up screen space. Repeats to handle simple nesting.
    """
    if not text:
        return text
    previous = None
    while previous != text:
        previous = text
        text = _BRACKETED_PATTERN.sub('', text)
    return re.sub(r'\s{2,}', ' ', text).strip()


def strip_html(text):
    """Turn an HTML fragment into plain text: drop tags, decode entities, collapse whitespace."""
    if not text:
        return ''
    text = re.sub(r'<br\s*/?>', ' ', text, flags=re.IGNORECASE)
    text = re.sub(r'<[^>]+>', '', text)
    return re.sub(r'\s+', ' ', html.unescape(text)).strip()
