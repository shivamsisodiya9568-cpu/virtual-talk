from django.contrib.auth import get_user_model
from django.utils import timezone


class ActiveUserMiddleware:
    """Tracks online presence and last_seen timestamp for authenticated users."""

    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if request.user.is_authenticated:
            now = timezone.now()
            # Update at most every 30 seconds to keep DB writes light
            if not request.user.is_online or (
                request.user.last_seen and (now - request.user.last_seen).total_seconds() > 30
            ):
                User = get_user_model()
                User.objects.filter(pk=request.user.pk).update(
                    is_online=True,
                    last_seen=now,
                )
                request.user.is_online = True
                request.user.last_seen = now
        return self.get_response(request)
