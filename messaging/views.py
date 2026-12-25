from django.contrib import messages
from django.contrib.auth.decorators import login_required
from django.db.models import Q
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.utils import timezone
from django.views.decorators.http import require_POST
from accounts.models import User
from friends.models import Block, Friendship
from notifications.services import create_notification
from rooms.models import VirtualRoom
from .models import Conversation, Message, RoomNote


@login_required
def inbox_view(request, username=None):
    friends = Friendship.friends_of(request.user)
    conversations = (
        Conversation.objects.filter(Q(user1=request.user) | Q(user2=request.user))
        .select_related('user1', 'user2')
        .order_by('-updated_at')
    )

    conv_items = []
    for c in conversations:
        other = c.other_user(request.user)
        if not Friendship.are_friends(request.user, other) or Block.is_blocked_either_way(request.user, other):
            continue
        conv_items.append({
            'conversation': c,
            'other': other,
            'last_message': c.last_message(),
            'unread': c.unread_count_for(request.user),
        })

    active_conv = None
    active_other = None
    thread_messages = []
    has_older_messages = False
    PAGE_SIZE = 40

    if username:
        active_other = get_object_or_404(User, username=username)
        if not Friendship.are_friends(request.user, active_other) or Block.is_blocked_either_way(request.user, active_other):
            messages.error(request, 'You can only message accepted friends.')
            return redirect('messaging:inbox')
        active_conv = Conversation.get_or_create_for_users(request.user, active_other)
    elif conv_items:
        active_conv = conv_items[0]['conversation']
        active_other = conv_items[0]['other']

    if active_conv:
        now = timezone.now()
        active_conv.messages.filter(is_delivered=False).exclude(sender=request.user).update(
            is_delivered=True, delivered_at=now
        )
        active_conv.messages.filter(is_read=False).exclude(sender=request.user).update(
            is_read=True, read_at=now
        )
        qs = active_conv.messages.select_related('sender', 'reply_to', 'reply_to__sender').prefetch_related('reactions')
        total_count = qs.count()
        if total_count > PAGE_SIZE:
            has_older_messages = True
            thread_messages = list(qs.order_by('-id')[:PAGE_SIZE])[::-1]
        else:
            thread_messages = list(qs.order_by('id'))

    return render(request, 'messaging/inbox.html', {
        'conv_items': conv_items,
        'friends': friends,
        'active_conv': active_conv,
        'active_other': active_other,
        'thread_messages': thread_messages,
        'has_older_messages': has_older_messages,
    })


@login_required
def message_history_view(request, username):
    """Paginated older messages endpoint for smooth skeleton-backed history loading."""
    target = get_object_or_404(User, username=username)
    if not Friendship.are_friends(request.user, target) or Block.is_blocked_either_way(request.user, target):
        return JsonResponse({'ok': False, 'error': 'Friends only'}, status=403)
    conv = Conversation.get_or_create_for_users(request.user, target)
    before_id = request.GET.get('before_id')
    try:
        limit = min(max(int(request.GET.get('limit', 30)), 1), 50)
    except (ValueError, TypeError):
        limit = 30
    qs = conv.messages.select_related('sender', 'reply_to', 'reply_to__sender').prefetch_related('reactions')
    if before_id:
        try:
            qs = qs.filter(id__lt=int(before_id))
        except (ValueError, TypeError):
            return JsonResponse({'ok': False, 'error': 'Invalid before_id'}, status=400)
    batch = list(qs.order_by('-id')[:limit + 1])
    has_more = len(batch) > limit
    batch = batch[:limit][::-1]
    return JsonResponse({
        'ok': True,
        'has_more': has_more,
        'messages': [m.to_dict() for m in batch],
    })


@login_required
@require_POST
def send_message_http_view(request, username):
    """HTTP/AJAX endpoint for sending a message (supports text, replies, and image attachments)."""
    target = get_object_or_404(User, username=username)
    if not Friendship.are_friends(request.user, target) or Block.is_blocked_either_way(request.user, target):
        return JsonResponse({'ok': False, 'error': 'Friends only'}, status=403)
    content = request.POST.get('content', '').strip()
    image = request.FILES.get('image')
    reply_to_id = request.POST.get('reply_to_id')
    if not content and not image:
        if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
            return JsonResponse({'ok': False, 'error': 'Empty message'}, status=400)
        return redirect('messaging:chat', username=username)
    conv = Conversation.get_or_create_for_users(request.user, target)
    reply_obj = None
    if reply_to_id:
        try:
            reply_obj = Message.objects.get(id=int(reply_to_id), conversation=conv)
        except (Message.DoesNotExist, ValueError, TypeError):
            reply_obj = None
    msg = Message.objects.create(
        conversation=conv,
        sender=request.user,
        content=content[:2000],
        image=image,
        reply_to=reply_obj,
    )
    conv.save(update_fields=['updated_at'])
    msg_dict = msg.to_dict()

    from asgiref.sync import async_to_sync
    from channels.layers import get_channel_layer
    channel_layer = get_channel_layer()
    if channel_layer:
        try:
            async_to_sync(channel_layer.group_send)(
                f'chat_{conv.id}',
                {'type': 'chat_message', 'message': msg_dict},
            )
        except Exception:
            pass

    create_notification(
        recipient=target,
        actor=request.user,
        notif_type='new_message',
        title=f'New message from {request.user.get_display_name()}',
        body=(content or 'Sent an image')[:120],
        link=f'/messages/{request.user.username}/',
    )
    if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
        return JsonResponse({'ok': True, 'message': msg_dict})
    return redirect('messaging:chat', username=username)


@login_required
@require_POST
def leave_room_note_view(request, room_id):
    room = get_object_or_404(VirtualRoom, id=room_id)
    if not room.can_user_enter(request.user):
        return JsonResponse({'ok': False, 'error': 'Access denied'}, status=403)
    content = request.POST.get('content', '').strip()
    if not content:
        messages.warning(request, 'Please write a message first.')
        return redirect('rooms:visit', username=room.owner.username)
    note = RoomNote.objects.create(
        room=room,
        author=request.user,
        content=content[:500],
        is_read_by_owner=(request.user == room.owner),
    )
    if request.user != room.owner:
        create_notification(
            recipient=room.owner,
            actor=request.user,
            notif_type='room_note',
            title=f'{request.user.get_display_name()} left a note in your room',
            body=content[:120],
            link='/rooms/my-room/',
        )
    if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
        return JsonResponse({
            'ok': True,
            'note': {
                'id': note.id,
                'author_name': request.user.get_display_name(),
                'author_username': request.user.username,
                'content': note.content,
                'created_at': note.created_at.strftime('%b %d, %H:%M'),
            },
        })
    messages.success(request, 'Note left in the room!')
    return redirect('rooms:visit', username=room.owner.username)
