"""
Unit tests for picture fetchers
"""
from django.test import TestCase
from unittest.mock import patch, MagicMock
import requests
from datetime import date, timedelta
from pictures.fetchers import (
    APODFetcher,
    WikipediaPODFetcher,
    BingPODFetcher,
    get_fetcher
)


class APODFetcherTest(TestCase):
    """Test cases for APODFetcher"""
    
    def setUp(self):
        """Set up test data"""
        self.fetcher = APODFetcher()
        self.test_date = date(2024, 1, 15)
    
    def test_source_name(self):
        """Test that source_name is set correctly"""
        self.assertEqual(self.fetcher.source_name, 'apod')
    
    def _mock_api(self, mock_get, **overrides):
        """Make requests.get return an APOD Basic API style entry"""
        entry = {
            'date': '2024-01-15',
            'post_id': 1,
            'title': 'Test APOD',
            'permalink': 'https://science.nasa.gov/image-article/apod-2024-january-15-test-apod/',
            'media_type': 'image',
            'explanation': (
                '<strong>Explanation:</strong> A <a href="https://science.nasa.gov/sun/">star</a> '
                'shines.<br><br><strong>Tomorrow\'s picture:</strong> a moon'
            ),
            'copyright': '<a href="https://example.com/jane">Jane Doe</a> (Example &amp; Co)',
            'url': 'https://science.nasa.gov/image-article/apod-2024-january-15-test-apod/',
            'hdurl': 'https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2024/january/test.jpg',
        }
        entry.update(overrides)
        mock_response = MagicMock()
        mock_response.json.return_value = entry
        mock_response.raise_for_status = MagicMock()
        mock_get.return_value = mock_response

    @patch('pictures.fetchers.requests.get')
    def test_fetch_success(self, mock_get):
        """Test successful fetch from the NASA Science APOD API"""
        self._mock_api(mock_get)

        result = self.fetcher.fetch(self.test_date)

        self.assertEqual(result['title'], 'Test APOD')
        self.assertEqual(result['date'], '2024-01-15')
        image = 'https://assets.science.nasa.gov/content/dam/science/cds/apod/apod/2024/january/test.jpg'
        self.assertEqual(result['image_url'], image)
        self.assertEqual(result['hd_image_url'], image)
        self.assertEqual(result['media_type'], 'image')
        self.assertEqual(result['source_url'],
                         'https://science.nasa.gov/image-article/apod-2024-january-15-test-apod/')

        # Requested the single-date endpoint (legacy YYMMDD), no API key
        mock_get.assert_called_once()
        self.assertEqual(mock_get.call_args[0][0],
                         'https://science.nasa.gov/wp-json/wp/v2/apod-basic/240115')
        self.assertNotIn('api_key', str(mock_get.call_args))

    @patch('pictures.fetchers.requests.get')
    def test_explanation_is_plain_text_without_label_or_teaser(self, mock_get):
        """HTML, the 'Explanation:' label and the 'Tomorrow's picture' teaser are removed"""
        self._mock_api(mock_get)
        result = self.fetcher.fetch(self.test_date)
        self.assertEqual(result['explanation'], 'A star shines.')

    @patch('pictures.fetchers.requests.get')
    def test_copyright_is_plain_text(self, mock_get):
        """The copyright HTML link becomes plain text; empty copyright becomes None"""
        self._mock_api(mock_get)
        self.assertEqual(self.fetcher.fetch(self.test_date)['copyright'], 'Jane Doe (Example & Co)')

        self._mock_api(mock_get, copyright='')
        self.assertIsNone(self.fetcher.fetch(self.test_date)['copyright'])

    @patch('pictures.fetchers.requests.get')
    def test_video_day_uses_still_image(self, mock_get):
        """Video days have no video URL in the API, so the still image is used"""
        self._mock_api(mock_get, media_type='video')
        result = self.fetcher.fetch(self.test_date)
        self.assertEqual(result['media_type'], 'image')
        self.assertTrue(result['image_url'].endswith('test.jpg'))

    @patch('pictures.fetchers.requests.get')
    def test_fetch_without_image_raises(self, mock_get):
        """An entry with no hdurl cannot be displayed"""
        self._mock_api(mock_get, hdurl=None)
        with self.assertRaises(ValueError):
            self.fetcher.fetch(self.test_date)

    @patch('pictures.fetchers.requests.get')
    def test_fetch_http_error_propagates(self, mock_get):
        """A 404 (e.g. a date that is not published yet) raises"""
        mock_get.return_value.raise_for_status.side_effect = requests.HTTPError('404')
        with self.assertRaises(requests.HTTPError):
            self.fetcher.fetch(self.test_date)

    def test_get_source_url(self):
        """Test get_source_url method"""
        url = self.fetcher.get_source_url(self.test_date)
        self.assertEqual(url, 'https://science.nasa.gov/apod/?date=240115')


class WikipediaPODFetcherTest(TestCase):
    """Test cases for WikipediaPODFetcher"""
    
    def setUp(self):
        """Set up test data"""
        self.fetcher = WikipediaPODFetcher()
        self.test_date = date(2024, 1, 15)
    
    def test_source_name(self):
        """Test that source_name is set correctly"""
        self.assertEqual(self.fetcher.source_name, 'wikipedia')
    
    @patch('pictures.fetchers.requests.get')
    def test_fetch_success(self, mock_get):
        """Test successful fetch from Wikipedia"""
        # Mock first API call (get images)
        mock_response1 = MagicMock()
        mock_response1.json.return_value = {
            'query': {
                'pages': [{
                    'images': [{
                        'title': 'File:Test_image.jpg'
                    }]
                }]
            }
        }
        mock_response1.raise_for_status = MagicMock()
        
        # Mock second API call (get image URL)
        mock_response2 = MagicMock()
        mock_response2.json.return_value = {
            'query': {
                'pages': [{
                    'imageinfo': [{
                        'url': 'https://upload.wikimedia.org/test_image.jpg'
                    }]
                }]
            }
        }
        mock_response2.raise_for_status = MagicMock()
        
        # Mock third API call (get description)
        mock_response3 = MagicMock()
        mock_response3.json.return_value = {
            'query': {
                'pages': [{
                    'revisions': [{
                        'slots': {
                            'main': {
                                'content': '|title=[[Test Title]]|caption=Test caption'
                            }
                        }
                    }]
                }]
            }
        }
        mock_response3.raise_for_status = MagicMock()
        
        mock_get.side_effect = [mock_response1, mock_response2, mock_response3]
        
        result = self.fetcher.fetch(self.test_date)
        
        self.assertEqual(result['date'], '2024-01-15')
        self.assertEqual(result['image_url'], 'https://upload.wikimedia.org/test_image.jpg')
        self.assertEqual(result['media_type'], 'image')
        self.assertIn('source_url', result)
        self.assertIn('wikipedia.org', result['source_url'])
    
    def test_get_source_url(self):
        """Test get_source_url method"""
        url = self.fetcher.get_source_url(self.test_date)
        expected = 'https://en.wikipedia.org/wiki/Wikipedia:Picture_of_the_day/January_15,_2024'
        self.assertEqual(url, expected)
    
    def test_clean_wikitext(self):
        """Test wikitext cleaning"""
        text = "'''Bold''' and ''italic'' [[Link|text]] [[AnotherLink]]"
        cleaned = self.fetcher._clean_wikitext(text)
        self.assertNotIn("'''", cleaned)
        self.assertNotIn("''", cleaned)
        self.assertNotIn("[[", cleaned)
        self.assertNotIn("]]", cleaned)
    
    def test_clean_filename_title(self):
        """Test filename to title conversion"""
        filename = "File:Test_Image_2024-01-15.jpg"
        title = self.fetcher._clean_filename_title(filename)
        self.assertNotIn("File:", title)
        self.assertNotIn(".jpg", title)
        self.assertNotIn("2024-01-15", title)
        self.assertIn("Test Image", title)


class BingPODFetcherTest(TestCase):
    """Test cases for BingPODFetcher"""
    
    def setUp(self):
        """Set up test data"""
        self.fetcher = BingPODFetcher()
        self.test_date = date(2024, 1, 15)
    
    def test_source_name(self):
        """Test that source_name is set correctly"""
        self.assertEqual(self.fetcher.source_name, 'bing')
    
    @patch('pictures.fetchers.requests.get')
    @patch('pictures.fetchers.date')
    def test_fetch_success(self, mock_date, mock_get):
        """Test successful fetch from Bing"""
        # Mock today's date
        mock_date.today.return_value = date(2024, 1, 15)
        mock_date_class = MagicMock()
        mock_date_class.today.return_value = date(2024, 1, 15)
        mock_date.side_effect = lambda *args, **kwargs: date(*args, **kwargs) if args else mock_date_class
        
        # Mock API response
        mock_response = MagicMock()
        mock_response.json.return_value = {
            'images': [{
                'startdate': '20240115',
                'url': '/th?id=OHR.TestImage_1920x1080.jpg',
                'title': 'Test Bing Image',
                'copyright': 'Test Copyright'
            }]
        }
        mock_response.raise_for_status = MagicMock()
        mock_get.return_value = mock_response
        
        result = self.fetcher.fetch(self.test_date)
        
        self.assertEqual(result['title'], 'Test Bing Image')
        self.assertEqual(result['date'], '2024-01-15')
        self.assertEqual(result['explanation'], 'Test Copyright')
        self.assertIn('bing.com', result['image_url'])
        self.assertEqual(result['media_type'], 'image')
        self.assertEqual(result['copyright'], 'Test Copyright')
        self.assertEqual(result['source_url'], 'https://www.bing.com')
    
    def test_get_source_url(self):
        """Test get_source_url method"""
        url = self.fetcher.get_source_url(self.test_date)
        self.assertEqual(url, 'https://www.bing.com')
    
    @patch('pictures.fetchers.requests.get')
    @patch('pictures.fetchers.date')
    def test_fetch_all_available(self, mock_date, mock_get):
        """Test fetch_all_available method"""
        mock_date_class = MagicMock()
        mock_date_class.today.return_value = date(2024, 1, 15)
        
        mock_response = MagicMock()
        mock_response.json.return_value = {
            'images': [
                {
                    'startdate': '20240115',
                    'url': '/th?id=OHR.Test1_1920x1080.jpg',
                    'title': 'Test 1',
                    'copyright': 'Copyright 1'
                },
                {
                    'startdate': '20240114',
                    'url': '/th?id=OHR.Test2_1920x1080.jpg',
                    'title': 'Test 2',
                    'copyright': 'Copyright 2'
                }
            ]
        }
        mock_response.raise_for_status = MagicMock()
        mock_get.return_value = mock_response
        
        results = self.fetcher.fetch_all_available(max_days=8)
        
        self.assertEqual(len(results), 2)
        self.assertEqual(results[0]['title'], 'Test 1')
        self.assertEqual(results[1]['title'], 'Test 2')
    
    @patch('pictures.fetchers.requests.get')
    def test_fetch_future_date_error(self, mock_get):
        """Test that fetching future dates raises an error"""
        from datetime import date as date_class
        
        # Use a future date relative to today
        future_date = date_class.today() + timedelta(days=1)
        
        with self.assertRaises(ValueError) as context:
            self.fetcher.fetch(future_date)
        
        self.assertIn('future', str(context.exception).lower())


class GetFetcherTest(TestCase):
    """Test cases for get_fetcher factory function"""
    
    def test_get_apod_fetcher(self):
        """Test getting APOD fetcher"""
        fetcher = get_fetcher('apod')
        self.assertIsInstance(fetcher, APODFetcher)
    
    def test_get_wikipedia_fetcher(self):
        """Test getting Wikipedia fetcher"""
        fetcher = get_fetcher('wikipedia')
        self.assertIsInstance(fetcher, WikipediaPODFetcher)
    
    def test_get_bing_fetcher(self):
        """Test getting Bing fetcher"""
        fetcher = get_fetcher('bing')
        self.assertIsInstance(fetcher, BingPODFetcher)
    
    def test_get_invalid_fetcher(self):
        """Test getting invalid fetcher raises error"""
        with self.assertRaises(ValueError) as context:
            get_fetcher('invalid')
        
        self.assertIn('Unknown source', str(context.exception))

