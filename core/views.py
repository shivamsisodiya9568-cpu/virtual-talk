from django.contrib.auth.decorators import login_required
from django.db.models import Q
from django.shortcuts import redirect, render
from django.utils import timezone
from accounts.models import User
from friends.models import Block, FriendRequest, Friendship
from messaging.models import Conversation, RoomNote
from notifications.models import Notification
from notifications.services import create_notification


def landing_view(request):
    if request.user.is_authenticated:
        return redirect('core:dashboard')
    return render(request, 'core/landing.html')


@login_required
def dashboard_view(request):
    friends = list(Friendship.friends_of(request.user))
    online_friends = [f for f in friends if f.is_recently_active()]
    birthday_friends = [f for f in friends if f.is_birthday_today()]

    # Create birthday notification once per day if a friend has a birthday today
    today = timezone.localdate()
    for bf in birthday_friends:
        already_notified = Notification.objects.filter(
            recipient=request.user,
            actor=bf,
            notif_type='birthday',
            created_at__date=today,
        ).exists()
        if not already_notified:
            create_notification(
                recipient=request.user,
                actor=bf,
                notif_type='birthday',
                title=f"Today is {bf.get_display_name()}'s birthday!",
                body='Visit their 3D room to celebrate and leave a birthday note.',
                link=f'/rooms/visit/{bf.username}/',
            )

    recent_convs = (
        Conversation.objects.filter(Q(user1=request.user) | Q(user2=request.user))
        .select_related('user1', 'user2')
        .order_by('-updated_at')[:5]
    )
    recent_chats = []
    for c in recent_convs:
        other = c.other_user(request.user)
        if Friendship.are_friends(request.user, other):
            recent_chats.append({
                'other': other,
                'last_message': c.last_message(),
                'unread': c.unread_count_for(request.user),
            })

    recent_notifications = Notification.objects.filter(recipient=request.user).select_related('actor')[:6]
    unread_room_notes = RoomNote.objects.filter(
        room__owner=request.user, is_read_by_owner=False
    ).select_related('author')[:5]
    pending_requests = FriendRequest.objects.filter(
        receiver=request.user, status='pending'
    ).select_related('sender')[:5]

    return render(request, 'core/dashboard.html', {
        'friends': friends,
        'online_friends': online_friends,
        'birthday_friends': birthday_friends,
        'recent_chats': recent_chats,
        'recent_notifications': recent_notifications,
        'unread_room_notes': unread_room_notes,
        'pending_requests': pending_requests,
        'moods': User.MOOD_CHOICES,
    })


@login_required
def discover_view(request):
    query = request.GET.get('q', '').strip()
    blocked_ids = set(
        Block.objects.filter(blocker=request.user).values_list('blocked_id', flat=True)
    ) | set(
        Block.objects.filter(blocked=request.user).values_list('blocker_id', flat=True)
    )
    users_qs = User.objects.exclude(id=request.user.id).exclude(id__in=blocked_ids)
    if query:
        users_qs = users_qs.filter(
            Q(username__icontains=query) | Q(display_name__icontains=query)
        )
    users_list = list(users_qs.order_by('-is_online', 'username')[:24])

    friend_ids = set(Friendship.friends_of(request.user).values_list('id', flat=True))
    sent_ids = set(
        FriendRequest.objects.filter(sender=request.user, status='pending').values_list('receiver_id', flat=True)
    )
    received_map = {
        fr.sender_id: fr.id
        for fr in FriendRequest.objects.filter(receiver=request.user, status='pending')
    }

    results = []
    for u in users_list:
        results.append({
            'user': u,
            'is_friend': u.id in friend_ids,
            'request_sent': u.id in sent_ids,
            'incoming_request_id': received_map.get(u.id),
        })

    return render(request, 'core/discover.html', {
        'query': query,
        'results': results,
    })


@login_required
def settings_view(request):
    return render(request, 'core/settings.html')


def manifest_view(request):
    return render(request, 'pwa/manifest.json', content_type='application/manifest+json')


def service_worker_view(request):
    resp = render(request, 'pwa/sw.js', content_type='application/javascript')
    resp['Service-Worker-Allowed'] = '/'
    resp['Cache-Control'] = 'no-cache, no-store, must-revalidate'
    return resp


def offline_view(request):
    return render(request, 'core/offline.html')
