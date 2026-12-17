from django.db.models import Q
from friends.models import FriendRequest
from messaging.models import Message
from notifications.models import Notification


def global_social_context(request):
    if not request.user.is_authenticated:
        return {}
    unread_notifs = Notification.objects.filter(recipient=request.user, is_read=False).count()
    pending_requests = FriendRequest.objects.filter(receiver=request.user, status='pending').count()
    unread_messages = (
        Message.objects.filter(
            Q(conversation__user1=request.user) | Q(conversation__user2=request.user),
            is_read=False,
        )
        .exclude(sender=request.user)
        .count()
    )
    return {
        'unread_notifications_count': unread_notifs,
        'pending_friend_requests_count': pending_requests,
        'unread_messages_count': unread_messages,
    }
