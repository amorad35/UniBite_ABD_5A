from .settings import *

# Variante para el backend REST con autenticación propia, sin tablas internas.
INSTALLED_APPS = [a for a in INSTALLED_APPS if a not in {
    'django.contrib.auth', 'django.contrib.contenttypes', 'django.contrib.sessions', 'django.contrib.messages',
}]
MIDDLEWARE = [m for m in MIDDLEWARE if m not in {
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
}]
TEMPLATES = [{**t, 'OPTIONS': {**t['OPTIONS'], 'context_processors': [
    c for c in t['OPTIONS']['context_processors'] if c not in {
        'django.contrib.auth.context_processors.auth', 'django.contrib.messages.context_processors.messages',
    }
]}} for t in TEMPLATES]
REST_FRAMEWORK = {
    **globals().get('REST_FRAMEWORK', {}),
    'DEFAULT_AUTHENTICATION_CLASSES': [],
    'DEFAULT_PERMISSION_CLASSES': ['rest_framework.permissions.IsAuthenticated'],
    'UNAUTHENTICATED_USER': None,
    'DEFAULT_RENDERER_CLASSES': ['rest_framework.renderers.JSONRenderer'],
}
