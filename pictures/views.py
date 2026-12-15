from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from django.utils import timezone
from datetime import date, timedelta
from .models import PictureOfTheDay, PictureSource, SourceConfiguration
from .serializers import PictureOfTheDaySerializer, PictureOfTheDayDetailSerializer


class PictureOfTheDayViewSet(viewsets.ReadOnlyModelViewSet):
    """
    API endpoint for Picture of the Day data from various sources
    
    list: Get all pictures (optionally filtered by source)
    retrieve: Get specific picture by ID
    today: Get today's picture (optionally filtered by source)
    by_date: Get picture for specific date (optionally filtered by source)
    """
    
    queryset = PictureOfTheDay.objects.all()
    serializer_class = PictureOfTheDaySerializer

    LIST_LIMIT = 10  # most pictures returned by list/<source>/ (the dropdown)
    
    def get_serializer_class(self):
        if self.action == 'retrieve' or self.action == 'today':
            return PictureOfTheDayDetailSerializer
        return PictureOfTheDaySerializer
    
    def _source_error(self, source):
        """Return a 400 Response if source is unknown or disabled, else None."""
        if source not in PictureSource.values:
            valid = ", ".join(PictureSource.values)
            return Response({'error': f'Invalid source: {source}. Valid sources: {valid}'},
                            status=status.HTTP_400_BAD_REQUEST)
        if not SourceConfiguration.is_source_enabled(source):
            return Response({'error': f'Source {source} is currently disabled'},
                            status=status.HTTP_400_BAD_REQUEST)
        return None

    def _picture_response(self, picture, source, not_found):
        """Serialize picture, or return a 404 with the given message."""
        if picture is None:
            return Response({'error': not_found}, status=status.HTTP_404_NOT_FOUND)
        return Response(self.get_serializer(picture).data)

    @staticmethod
    def _today_or_yesterday(source):
        """Picture for today, falling back to yesterday; None if neither exists."""
        today = timezone.now().date()
        return (PictureOfTheDay.objects
                .filter(source=source, date__in=[today, today - timedelta(days=1)])
                .order_by('-date').first())

    def get_queryset(self):
        """Filter by source if provided in query params (for list view)"""
        queryset = super().get_queryset()
        source = self.request.query_params.get('source', None)
        if source:
            queryset = queryset.filter(source=source)
        return queryset
    
    @action(detail=False, methods=['get'], url_path='today/(?P<source>[^/.]+)')
    def today(self, request, source=None):
        """Get today's picture (or yesterday's if today's is not fetched yet)"""
        error = self._source_error(source)
        if error:
            return error
        return self._picture_response(
            self._today_or_yesterday(source), source,
            f'No {source} picture available. Please run the fetch command.')

    @action(detail=False, methods=['get'], url_path='date/(?P<date_str>[^/.]+)/(?P<source>[^/.]+)')
    def by_date(self, request, date_str=None, source=None):
        """Get picture for specific date and source (format: YYYY-MM-DD)"""
        error = self._source_error(source)
        if error:
            return error
        try:
            picture_date = date.fromisoformat(date_str)
        except ValueError:
            return Response({'error': 'Invalid date format. Use YYYY-MM-DD'},
                            status=status.HTTP_400_BAD_REQUEST)
        picture = PictureOfTheDay.objects.filter(source=source, date=picture_date).first()
        return self._picture_response(picture, source, f'No {source} picture found for {date_str}')

    @action(detail=False, methods=['get'], url_path='latest/(?P<source>[^/.]+)')
    def latest(self, request, source=None):
        """Get the most recent picture for a specific source"""
        error = self._source_error(source)
        if error:
            return error
        picture = PictureOfTheDay.objects.filter(source=source).order_by('-date').first()
        return self._picture_response(picture, source, f'No {source} picture available')

    @action(detail=False, methods=['get'])
    def sources(self, request):
        """Get list of available (enabled) sources"""
        # Get all source configurations
        configs = SourceConfiguration.objects.all()
        
        # Build response with enabled sources
        sources = []
        for config in configs:
            if config.is_enabled:
                sources.append({
                    'value': config.source,
                    'label': config.label,
                    'enabled': True
                })
        
        # If no configurations exist, return all sources as enabled (backward compatibility)
        if not configs.exists():
            sources = [
                {
                    'value': choice[0],
                    'label': choice[1],
                    'enabled': True
                }
                for choice in PictureSource.choices
            ]
        
        return Response(sources)
    
    @action(detail=False, methods=['get'])
    def all_recent(self, request):
        """Get all recent pictures from all enabled sources for random selection
        
        Returns a pool of pictures that gives each individual picture equal probability:
        - For sources like Wikipedia and APOD: returns today's (or yesterday's) picture
        - For Bing: returns multiple recent pictures (last 8 days) to balance the pool
        """
        enabled_sources = SourceConfiguration.get_enabled_sources()

        if not enabled_sources:
            return Response(
                {'error': 'No picture sources are currently enabled'},
                status=status.HTTP_400_BAD_REQUEST
            )

        pictures = []
        for source in enabled_sources:
            if source == 'bing':
                continue  # Bing contributes several recent pictures, below
            picture = self._today_or_yesterday(source)
            if picture:
                pictures.append(picture)

        if 'bing' in enabled_sources:
            pictures.extend(PictureOfTheDay.objects.filter(source='bing').order_by('-date')[:8])

        serializer = PictureOfTheDaySerializer(pictures, many=True)
        return Response(serializer.data)
    
    @action(detail=False, methods=['get'], url_path='list/(?P<source>[^/.]+)')
    def list_by_source(self, request, source=None):
        """Get the most recent pictures (up to LIST_LIMIT) for a source, newest first.

        Capped so the extension's picture dropdown stays short even if old pictures have not
        been cleaned up yet.
        """
        error = self._source_error(source)
        if error:
            return error
        pictures = PictureOfTheDay.objects.filter(source=source).order_by('-date')[:self.LIST_LIMIT]
        serializer = PictureOfTheDaySerializer(pictures, many=True)
        return Response(serializer.data)

