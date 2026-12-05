import os
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent.parent

SECRET_KEY = os.getenv('DJANGO_SECRET_KEY', 'django-insecure-tour-key-2026')

DEBUG = os.getenv('DEBUG', 'False') == 'True'

ALLOWED_HOSTS = os.getenv('ALLOWED_HOSTS', '*').split(',')

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'rest_framework.authtoken',
    'corsheaders',
    'api',
]

MIDDLEWARE = [
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'tour_backend.urls'

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'tour_backend.wsgi.application'

import sys

# DATABASE RESILIENCE & SCALABILITY FOR CLOUD SQL & BUSINESS INTELLIGENCE
# By default, use connection pooling and automatic UNIX sockets for direct GCP connections.
# Optionally configures a replica database to cleanly segregate live transaction logs from BI reporting queries.

db_host = os.getenv('POSTGRES_HOST', 'db')
db_port = os.getenv('POSTGRES_PORT', '5432')

# Detect if we should route over Unix socket (standard Cloud run socket path starting with '/')
db_config = {
    'ENGINE': 'django.db.backends.postgresql',
    'NAME': os.getenv('POSTGRES_DB', 'tour_db'),
    'USER': os.getenv('POSTGRES_USER', 'tour_user'),
    'PASSWORD': os.getenv('POSTGRES_PASSWORD', 'tour_pass'),
    'CONN_MAX_AGE': int(os.getenv('CONN_MAX_AGE', 600)),  # Reuse connections up to 10 mins (Resilience)
    'OPTIONS': {
        'connect_timeout': 10,
        # Set parameters to optimize connection persistence on Cloud Run container scales
        'keepalives': 1,
        'keepalives_idle': 30,
        'keepalives_interval': 10,
        'keepalives_count': 5,
    }
}

if db_host.startswith('/'):
    # Connection via Unix Socket (Cloud Run sidecar or direct socket attachment)
    db_config['HOST'] = db_host
else:
    db_config['HOST'] = db_host
    db_config['PORT'] = db_port

DATABASES = {
    'default': db_config,
}

# Scalability for Business Intelligence:
# When active, BI analytical dashboards can direct read workloads to a secondary read-replica database.
# Configure 'POSTGRES_REPLICA_HOST' to enable this separation.
if os.getenv('POSTGRES_REPLICA_HOST'):
    DATABASES['replica'] = {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.getenv('POSTGRES_DB', 'tour_db'),
        'USER': os.getenv('POSTGRES_USER', 'tour_user'),
        'PASSWORD': os.getenv('POSTGRES_PASSWORD', 'tour_pass'),
        'HOST': os.getenv('POSTGRES_REPLICA_HOST'),
        'PORT': os.getenv('POSTGRES_REPLICA_PORT', '5432'),
        'CONN_MAX_AGE': int(os.getenv('CONN_MAX_AGE', 600)),
        'OPTIONS': {
            'connect_timeout': 5,
        }
    }


AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

STATIC_URL = 'static/'
STATIC_ROOT = os.path.join(BASE_DIR, 'staticfiles')
STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

CORS_ALLOW_ALL_ORIGINS = os.getenv('CORS_ALLOW_ALL_ORIGINS', 'False') == 'True'
CORS_ALLOWED_ORIGINS = os.getenv('CORS_ALLOWED_ORIGINS', '').split(',') if os.getenv('CORS_ALLOWED_ORIGINS') else []

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework.authentication.TokenAuthentication',
    ],
    # MSJ-365: deny by default; public endpoints opt in with AllowAny.
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticated',
    ]
}
