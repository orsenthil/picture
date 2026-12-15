from django.shortcuts import render


def picture_of_the_day_view(request):
    """Render the Picture of the Day page"""
    return render(request, 'pictures/picture_of_the_day.html')


def privacy_policy_view(request):
    """Render the Privacy Policy page"""
    return render(request, 'pictures/privacy.html')
