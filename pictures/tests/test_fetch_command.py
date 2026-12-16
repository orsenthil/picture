"""
Tests for the fetch_picture management command
"""
from django.test import TestCase
from django.core.management import call_command, CommandError
from datetime import date
from io import StringIO
from unittest.mock import patch, MagicMock
from pictures.models import PictureOfTheDay, PictureSource


class FetchPictureCommandTest(TestCase):
    """Test cases for fetch_picture management command"""
    
    def setUp(self):
        """Never reach the network: stub the AI caption and image download/metadata steps,
        even when a developer's .env has a real OPENROUTER_API_KEY."""
        text_patcher = patch('pictures.management.commands.fetch_picture.TextProcessor')
        text_cls = text_patcher.start()
        text_cls.return_value.process_picture_description.return_value = 'A short test caption'
        self.addCleanup(text_patcher.stop)

        image_patcher = patch('pictures.management.commands.fetch_picture.ImageProcessor')
        image_cls = image_patcher.start()
        image_cls.return_value.get_image_metadata.return_value = (1920, 1080, 1024)
        self.addCleanup(image_patcher.stop)
    
    @patch('pictures.management.commands.fetch_picture.get_fetcher')
    def test_fetch_picture_creates_new(self, mock_get_fetcher):
        """Test that fetch_picture creates a new picture"""
        # Mock the fetcher
        mock_fetcher = MagicMock()
        mock_get_fetcher.return_value = mock_fetcher
        
        # Mock fetch response
        today = date.today()
        mock_fetcher.fetch.return_value = {
            'date': today.strftime('%Y-%m-%d'),
            'title': 'Test Picture',
            'explanation': 'Test explanation',
            'image_url': 'https://example.com/image.jpg',
            'media_type': 'image'
        }
        
        # Count before
        count_before = PictureOfTheDay.objects.count()
        
        # Run command
        out = StringIO()
        call_command('fetch_picture', source='apod', stdout=out, stderr=out)
        
        # Count after
        count_after = PictureOfTheDay.objects.count()
        self.assertEqual(count_after, count_before + 1)
        
        # Verify picture was created
        picture = PictureOfTheDay.objects.get(source=PictureSource.APOD, date=today)
        self.assertEqual(picture.title, 'Test Picture')
        self.assertEqual(picture.original_explanation, 'Test explanation')
    
    @patch('pictures.management.commands.fetch_picture.get_fetcher')
    def test_fetch_picture_does_not_duplicate(self, mock_get_fetcher):
        """Test that fetch_picture doesn't create duplicates"""
        # Create existing picture
        today = date.today()
        PictureOfTheDay.objects.create(
            source=PictureSource.APOD,
            date=today,
            title='Existing Picture',
            original_explanation='Existing explanation',
            image_url='https://example.com/image.jpg'
        )
        
        # Mock the fetcher
        mock_fetcher = MagicMock()
        mock_get_fetcher.return_value = mock_fetcher
        mock_fetcher.fetch.return_value = {
            'date': today.strftime('%Y-%m-%d'),
            'title': 'New Picture',
            'explanation': 'New explanation',
            'image_url': 'https://example.com/image.jpg',
            'media_type': 'image'
        }
        
        # Count before
        count_before = PictureOfTheDay.objects.count()
        
        # Run command (without --force)
        out = StringIO()
        call_command('fetch_picture', source='apod', stdout=out, stderr=out)
        
        # Count should be unchanged
        count_after = PictureOfTheDay.objects.count()
        self.assertEqual(count_after, count_before)
        
        # Picture should still have original title
        picture = PictureOfTheDay.objects.get(source=PictureSource.APOD, date=today)
        self.assertEqual(picture.title, 'Existing Picture')
    
    @patch('pictures.management.commands.fetch_picture.get_fetcher')
    @patch('pictures.management.commands.fetch_picture.ImageProcessor')
    @patch('pictures.management.commands.fetch_picture.TextProcessor')
    def test_fetch_picture_force_update(self, mock_text_processor, mock_image_processor, mock_get_fetcher):
        """Test that --force updates existing picture and allows reprocessing"""
        # Create existing picture
        today = date.today()
        PictureOfTheDay.objects.create(
            source=PictureSource.APOD,
            date=today,
            title='Old Title',
            original_explanation='Old explanation',
            image_url='https://example.com/image.jpg',
            is_processed=True
        )
        
        # Mock the fetcher
        mock_fetcher = MagicMock()
        mock_get_fetcher.return_value = mock_fetcher
        mock_fetcher.fetch.return_value = {
            'date': today.strftime('%Y-%m-%d'),
            'title': 'New Title',
            'explanation': 'New explanation',
            'image_url': 'https://example.com/new-image.jpg',
            'media_type': 'image'
        }
        
        # Mock image processor
        mock_img_processor_instance = MagicMock()
        mock_image_processor.return_value = mock_img_processor_instance
        mock_img_processor_instance.get_image_metadata.return_value = (1920, 1080, 1024000)
        
        # Mock text processor to prevent actual API calls
        mock_txt_processor_instance = MagicMock()
        mock_text_processor.return_value = mock_txt_processor_instance
        mock_txt_processor_instance.process_picture_description.return_value = 'A stunning nebula glowing in deep space'
        
        # Run command with --force
        out = StringIO()
        call_command('fetch_picture', source='apod', force=True, stdout=out, stderr=out)
        
        # Picture should be updated
        picture = PictureOfTheDay.objects.get(source=PictureSource.APOD, date=today)
        self.assertEqual(picture.title, 'New Title')
        self.assertEqual(picture.original_explanation, 'New explanation')
        # When force is used, is_processed is reset to False in save_picture,
        # then process_text runs and sets it back to True
        self.assertTrue(picture.is_processed)
        # Verify that processing was called (indicating the reset allowed reprocessing)
        mock_txt_processor_instance.process_picture_description.assert_called_once()
    
    @patch('pictures.management.commands.fetch_picture.get_fetcher')
    def test_fetch_picture_with_date(self, mock_get_fetcher):
        """Test fetching picture for specific date"""
        # Mock the fetcher
        mock_fetcher = MagicMock()
        mock_get_fetcher.return_value = mock_fetcher
        
        target_date = date(2024, 1, 15)
        mock_fetcher.fetch.return_value = {
            'date': target_date.strftime('%Y-%m-%d'),
            'title': 'Specific Date Picture',
            'explanation': 'Test explanation',
            'image_url': 'https://example.com/image.jpg',
            'media_type': 'image'
        }
        
        # Run command with date
        out = StringIO()
        call_command('fetch_picture', source='apod', date='2024-01-15', stdout=out, stderr=out)
        
        # Verify picture was created with correct date
        picture = PictureOfTheDay.objects.get(source=PictureSource.APOD, date=target_date)
        self.assertEqual(picture.title, 'Specific Date Picture')
    
    @patch('pictures.management.commands.fetch_picture.get_fetcher')
    def test_fetch_picture_invalid_date(self, mock_get_fetcher):
        """Test that invalid date format is handled"""
        # Mock the fetcher
        mock_fetcher = MagicMock()
        mock_get_fetcher.return_value = mock_fetcher
        
        # Run command with invalid date
        out = StringIO()
        with self.assertRaises(CommandError) as ctx:
            call_command('fetch_picture', source='apod', date='invalid-date', stdout=out, stderr=out)
        self.assertIn('Invalid date format', str(ctx.exception))
        
        # Should not create any picture
        count = PictureOfTheDay.objects.count()
        self.assertEqual(count, 0)
        
    
    @patch('pictures.management.commands.fetch_picture.get_fetcher')
    @patch('pictures.management.commands.fetch_picture.ImageProcessor')
    def test_fetch_picture_get_metadata(self, mock_image_processor, mock_get_fetcher):
        """Test that image metadata is retrieved"""
        # Mock the fetcher
        mock_fetcher = MagicMock()
        mock_get_fetcher.return_value = mock_fetcher
        
        today = date.today()
        mock_fetcher.fetch.return_value = {
            'date': today.strftime('%Y-%m-%d'),
            'title': 'Test Picture',
            'explanation': 'Test explanation',
            'image_url': 'https://example.com/image.jpg',
            'media_type': 'image'
        }
        
        # Mock image processor
        mock_processor_instance = MagicMock()
        mock_image_processor.return_value = mock_processor_instance
        mock_processor_instance.get_image_metadata.return_value = (1920, 1080, 1024000)
        
        # Run command
        out = StringIO()
        call_command('fetch_picture', source='apod', stdout=out, stderr=out)
        
        # Verify metadata was set
        picture = PictureOfTheDay.objects.get(source=PictureSource.APOD, date=today)
        self.assertEqual(picture.image_width, 1920)
        self.assertEqual(picture.image_height, 1080)
        self.assertEqual(picture.image_size_bytes, 1024000)
    
    @patch('pictures.management.commands.fetch_picture.get_fetcher')
    def test_fetch_picture_all_sources(self, mock_get_fetcher):
        """Test fetching from different sources"""
        sources = ['apod', 'wikipedia', 'bing']
        today = date.today()
        
        for source in sources:
            # Mock the fetcher
            mock_fetcher = MagicMock()
            mock_get_fetcher.return_value = mock_fetcher
            mock_fetcher.fetch.return_value = {
                'date': today.strftime('%Y-%m-%d'),
                'title': f'{source} Picture',
                'explanation': 'Test explanation',
                'image_url': 'https://example.com/image.jpg',
                'media_type': 'image'
            }
            
            # Run command
            out = StringIO()
            call_command('fetch_picture', source=source, stdout=out, stderr=out)
            
            # Verify picture was created
            picture = PictureOfTheDay.objects.get(source=source, date=today)
            self.assertEqual(picture.title, f'{source} Picture')



class FetchPictureFailureExitTests(TestCase):
    """A failed fetch must raise so the process exits non-zero"""

    @patch('pictures.management.commands.fetch_picture.get_fetcher')
    def test_fetch_error_is_raised(self, mock_get_fetcher):
        mock_get_fetcher.return_value.fetch.side_effect = ValueError('404 from upstream')
        with self.assertRaises(ValueError):
            call_command('fetch_picture', source='apod', skip_text=True, stdout=StringIO())
        self.assertEqual(PictureOfTheDay.objects.count(), 0)

    @patch('pictures.management.commands.fetch_picture.get_fetcher')
    def test_fetch_all_partial_failure_is_raised(self, mock_get_fetcher):
        good = {'date': '2024-01-15', 'title': 'Good', 'explanation': 'e',
                'image_url': 'https://example.com/a.jpg', 'media_type': 'image'}
        bad = {'date': '2024-01-14', 'title': 'Bad'}  # missing fields -> save fails
        mock_get_fetcher.return_value.fetch_all_available.return_value = [good, bad]
        with patch('pictures.management.commands.fetch_picture.ImageProcessor'):
            with self.assertRaises(CommandError) as ctx:
                call_command('fetch_picture', source='bing', fetch_all=True, skip_text=True, stdout=StringIO())
        self.assertIn('1 failed', str(ctx.exception))
        self.assertTrue(PictureOfTheDay.objects.filter(title='Good').exists())

    @patch('pictures.management.commands.fetch_picture.get_fetcher')
    def test_default_date_is_utc(self, mock_get_fetcher):
        from datetime import datetime, timezone
        mock_get_fetcher.return_value.fetch.side_effect = ValueError('stop')
        with self.assertRaises(ValueError):
            call_command('fetch_picture', source='apod', skip_text=True, stdout=StringIO())
        asked = mock_get_fetcher.return_value.fetch.call_args[0][0]
        self.assertEqual(asked, datetime.now(timezone.utc).date())
