from asgiref.sync import async_to_sync
from channels.layers import get_channel_layer
from .models import Notification


def create_notification(recipient, notif_type, title, body='', link='', actor=None):
    if recipient is None:
        return None
    notif = Notification.objects.create(
        recipient=recipient,
        actor=actor,
        notif_type=notif_type,
        title=title[:120],
        body=body[:300],
        link=link[:200],
    )
    channel_layer = get_channel_layer()
    if channel_layer:
        try:
            async_to_sync(channel_layer.group_send)(
                f'notifications_{recipient.id}',
                {
                    'type': 'push_notification',
                    'notification': notif.to_dict(),
                },
            )
        except Exception:
            pass
    return notif
