"""
Unified command to fetch and process pictures from any source
"""
import os
from datetime import date, datetime, timezone as dt_timezone
from django.core.management.base import BaseCommand, CommandError
from django.conf import settings
from django.utils import timezone
from pictures.models import PictureOfTheDay, PictureSource
from pictures.fetchers import get_fetcher
from pictures.processors import ImageProcessor, TextProcessor
from pictures.utils import sanitize_html_entities


class Command(BaseCommand):
    help = 'Fetch and process Picture of the Day from various sources'

    def add_arguments(self, parser):
        parser.add_argument(
            '--source',
            type=str,
            choices=[choice[0] for choice in PictureSource.choices],
            default='apod',
            help='Source to fetch from (default: apod)',
        )
        parser.add_argument(
            '--date',
            type=str,
            help='Fetch picture for specific date (YYYY-MM-DD)',
        )
        parser.add_argument(
            '--force',
            action='store_true',
            help='Force re-processing even if already processed',
        )
        parser.add_argument(
            '--download-image',
            action='store_true',
            help='Download and store image locally',
        )
        parser.add_argument(
            '--process-text',
            action='store_true',
            default=True,
            help='Write AI captions with OpenRouter (default: True)',
        )
        parser.add_argument(
            '--skip-text',
            action='store_true',
            help='Skip AI caption processing (useful locally without an OpenRouter key)',
        )
        parser.add_argument(
            '--fetch-all',
            action='store_true',
            help='Fetch all available pictures (for sources that support multiple images like Bing)',
        )

    def handle(self, *args, **options):
        source = options.get('source', 'apod')
        target_date = options.get('date')
        force = options.get('force', False)
        download_image = options.get('download_image', False)
        process_text = options.get('process_text', True) and not options.get('skip_text', False)
        fetch_all = options.get('fetch_all', False)
        
        try:
            fetcher = get_fetcher(source)
            
            if fetch_all and hasattr(fetcher, 'fetch_all_available'):
                self.stdout.write(f'Fetching all available {source.upper()} pictures...')
                all_pictures = fetcher.fetch_all_available()
                
                self.stdout.write(f'Found {len(all_pictures)} pictures')
                
                failures = 0
                for picture_data in all_pictures:
                    picture_date = datetime.strptime(picture_data['date'], '%Y-%m-%d').date()
                    self.stdout.write(f'Processing {source.upper()} for {picture_date}...')

                    try:
                        picture, created = self.save_picture(source, picture_data, force)

                        if created:
                            self.stdout.write(self.style.SUCCESS(f'Created: {picture.title}'))
                        else:
                            self.stdout.write(self.style.WARNING(f'Exists: {picture.title}'))

                        if picture.media_type == 'image':
                            self.get_image_metadata(picture)

                        if download_image and picture.media_type == 'image':
                            self.download_and_store_image(picture)

                        if process_text and (not picture.is_processed or force):
                            self.process_text(picture, source)
                    except Exception as e:
                        failures += 1
                        self.stdout.write(self.style.ERROR(
                            f'Error processing {picture_date}: {str(e)}'
                        ))
                        continue

                succeeded = len(all_pictures) - failures
                if failures:
                    raise CommandError(
                        f'Processed {succeeded}/{len(all_pictures)} pictures ({failures} failed)'
                    )
                else:
                    self.stdout.write(self.style.SUCCESS(f'Successfully processed {len(all_pictures)} pictures!'))
                return
            
            if target_date:
                try:
                    picture_date = datetime.strptime(target_date, '%Y-%m-%d').date()
                except ValueError:
                    raise CommandError('Invalid date format. Use YYYY-MM-DD')
            else:
                # UTC date, independent of TIME_ZONE (which only affects the admin)
                picture_date = timezone.now().astimezone(dt_timezone.utc).date()
            
            self.stdout.write(f'Fetching {source.upper()} for {picture_date}...')
            
            picture_data = fetcher.fetch(picture_date)
            
            picture, created = self.save_picture(source, picture_data, force)
            
            if created:
                self.stdout.write(self.style.SUCCESS(f'Created new picture: {picture.title}'))
            else:
                self.stdout.write(self.style.WARNING(f'Picture already exists: {picture.title}'))
            
            if picture.media_type == 'image':
                self.stdout.write('Getting image metadata...')
                self.get_image_metadata(picture)
                self.stdout.write(self.style.SUCCESS('Image metadata retrieved ✓'))
            
            if download_image and picture.media_type == 'image':
                self.stdout.write('Downloading image...')
                self.download_and_store_image(picture)
                self.stdout.write(self.style.SUCCESS('Image downloaded ✓'))
            
            if process_text and (not picture.is_processed or force):
                self.stdout.write('Processing text with OpenRouter...')
                self.process_text(picture, source)
                self.stdout.write(self.style.SUCCESS('Processing complete!'))
            elif picture.is_processed and not force:
                self.stdout.write('Picture already processed. Use --force to reprocess.')
                
        except CommandError:
            raise
        except Exception as e:
            # Log it, then re-raise so the process exits non-zero (the k8s Job fails,
            # and Sentry sees the exception) instead of reporting a silent success.
            self.stdout.write(self.style.ERROR(f'Error: {str(e)}'))
            raise

    def save_picture(self, source, picture_data, force=False):
        """Save picture data to database"""
        picture_date = datetime.strptime(picture_data['date'], '%Y-%m-%d').date()
        
        # Sanitize title and explanation to remove HTML entities
        sanitized_title = sanitize_html_entities(picture_data['title'])
        sanitized_explanation = sanitize_html_entities(picture_data['explanation'])
        sanitized_copyright = sanitize_html_entities(picture_data.get('copyright')) if picture_data.get('copyright') else None
        
        defaults = {
            'title': sanitized_title,
            'original_explanation': sanitized_explanation,
            'media_type': picture_data.get('media_type', 'image'),
            'image_url': picture_data.get('image_url', ''),
            'hd_image_url': picture_data.get('hd_image_url'),
            'thumbnail_url': picture_data.get('thumbnail_url'),
            'copyright': sanitized_copyright,
            'source_url': picture_data.get('source_url'),
        }
        
        if force:
            picture, created = PictureOfTheDay.objects.update_or_create(
                source=source,
                date=picture_date,
                defaults=defaults
            )
            if not created:
                picture.is_processed = False
                picture.processing_error = None
                picture.save()
        else:
            picture, created = PictureOfTheDay.objects.get_or_create(
                source=source,
                date=picture_date,
                defaults=defaults
            )
        
        return picture, created

    def get_image_metadata(self, picture):
        """Get image metadata (width, height, size) from full resolution URL"""
        try:
            image_processor = ImageProcessor()
            
            image_url = picture.hd_image_url or picture.image_url
            
            if not image_url:
                self.stdout.write(self.style.WARNING('No image URL available'))
                return
            
            width, height, size_bytes = image_processor.get_image_metadata(image_url)
            
            if width and height and size_bytes:
                picture.image_width = width
                picture.image_height = height
                picture.image_size_bytes = size_bytes
                picture.save()
                self.stdout.write(f'  Dimensions: {width}x{height}, Size: {size_bytes / (1024*1024):.2f} MB')
            else:
                self.stdout.write(self.style.WARNING('  Could not retrieve image metadata'))
                
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'Error getting image metadata: {str(e)}'))

    def download_and_store_image(self, picture):
        """Download image and store locally with size information"""
        try:
            image_processor = ImageProcessor()
            
            image_url = picture.hd_image_url or picture.image_url
            
            if not image_url:
                self.stdout.write(self.style.WARNING('No image URL available'))
                return
            
            local_path = image_processor.get_image_path(
                picture.source,
                picture.date
            )
            
            full_path = os.path.join(settings.MEDIA_ROOT, local_path)
            
            _, width, height, size_bytes = image_processor.download_image(
                image_url,
                full_path
            )
            
            picture.local_image_path = local_path
            picture.image_width = width
            picture.image_height = height
            picture.image_size_bytes = size_bytes
            picture.save()
            
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'Error downloading image: {str(e)}'))
            picture.processing_error = f"Image download error: {str(e)}"
            picture.save()
            raise

    def process_text(self, picture, source):
        """
        Process picture explanation with OpenRouter using the unified function.
        Creates a short, high-quality phrase describing the picture and where it is.
        Used for all picture sources.
        """
        try:
            text_processor = TextProcessor()
            
            # Context mapping for all sources
            context_map = {
                'apod': 'astronomy',
                'wikipedia': 'general',
                'bing': 'general',
            }
            context = context_map.get(source, 'general')
            
            # Use unified processing function for all sources
            # This creates a short phrase naming the subject and its place
            processed_text = text_processor.process_picture_description(
                picture.original_explanation,
                context,
                title=picture.title
            )

            # Sanitize processed text to remove HTML entities
            picture.processed_explanation = sanitize_html_entities(processed_text)
            picture.is_processed = True
            picture.processing_error = None
            picture.save()

            self.stdout.write(f'Text processed: "{processed_text}" ✓')
            
        except Exception as e:
            picture.processing_error = str(e)
            picture.save()
            raise