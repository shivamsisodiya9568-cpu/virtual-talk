import json
from django.conf import settings
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, redirect, render
from django.views.decorators.http import require_POST
from .models import Notification, PushSubscription


@login_required
def notifications_center_view(request):
    items = Notification.objects.filter(recipient=request.user).select_related('actor')[:60]
    unread_count = Notification.objects.filter(recipient=request.user, is_read=False).count()
    has_push = PushSubscription.objects.filter(user=request.user).exists()
    return render(request, 'notifications/center.html', {
        'notifications_list': items,
        'unread_notifications': unread_count,
        'has_push_subscription': has_push,
        'vapid_public_key': getattr(settings, 'VAPID_PUBLIC_KEY', ''),
    })


@login_required
@require_POST
def mark_read_view(request, notif_id):
    notif = get_object_or_404(Notification, id=notif_id, recipient=request.user)
    notif.is_read = True
    notif.save(update_fields=['is_read'])
    if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
        return JsonResponse({'ok': True})
    if notif.link:
        return redirect(notif.link)
    return redirect('notifications:center')


@login_required
@require_POST
def mark_all_read_view(request):
    Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True)
    if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
        return JsonResponse({'ok': True})
    return redirect('notifications:center')


@login_required
@require_POST
def push_subscribe_view(request):
    try:
        data = json.loads(request.body.decode('utf-8'))
    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({'ok': False, 'error': 'Invalid JSON'}, status=400)

    endpoint = str(data.get('endpoint', '')).strip()[:500]
    keys = data.get('keys') or {}
    p256dh = str(keys.get('p256dh', '')).strip()[:255]
    auth = str(keys.get('auth', '')).strip()[:255]
    if not endpoint.startswith('https://') or not p256dh or not auth:
        return JsonResponse({'ok': False, 'error': 'Invalid push subscription payload'}, status=400)

    PushSubscription.objects.update_or_create(
        endpoint=endpoint,
        defaults={
            'user': request.user,
            'p256dh': p256dh,
            'auth': auth,
            'user_agent': request.META.get('HTTP_USER_AGENT', '')[:240],
        },
    )
    return JsonResponse({'ok': True})


@login_required
@require_POST
def push_unsubscribe_view(request):
    try:
        data = json.loads(request.body.decode('utf-8'))
    except (json.JSONDecodeError, UnicodeDecodeError):
        data = {}
    endpoint = str(data.get('endpoint', '')).strip()
    qs = PushSubscription.objects.filter(user=request.user)
    if endpoint:
        qs = qs.filter(endpoint=endpoint)
    qs.delete()
    return JsonResponse({'ok': True})


@login_required
def push_vapid_key_view(request):
    key = getattr(settings, 'VAPID_PUBLIC_KEY', '')
    return JsonResponse({
        'ok': True,
        'configured': bool(key),
        'vapid_public_key': key,
    })
