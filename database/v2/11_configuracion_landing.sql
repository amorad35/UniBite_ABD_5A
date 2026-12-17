
-- UniBite | ABD 5A | Configuracion de la landing page
-- Actualizacion incremental: de 36 a 37 tablas.
-- PostgreSQL 18.
-- No elimina ni modifica las tablas existentes.

BEGIN;

CREATE TABLE unibite.configuracion_landing (

    id_configuracion_landing BIGINT PRIMARY KEY DEFAULT 1,

    titulo_principal VARCHAR(150) NOT NULL,

    subtitulo_principal VARCHAR(150),

    descripcion TEXT NOT NULL,

    anuncio TEXT,

    mostrar_anuncio BOOLEAN NOT NULL DEFAULT FALSE,

    correo_contacto VARCHAR(254),

    id_usuario BIGINT,

    fecha_actualizacion TIMESTAMPTZ NOT NULL
        DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT ck_landing_registro_unico
        CHECK (id_configuracion_landing = 1),

    CONSTRAINT ck_landing_titulo
        CHECK (btrim(titulo_principal) <> ''),

    CONSTRAINT ck_landing_descripcion
        CHECK (btrim(descripcion) <> ''),

    CONSTRAINT ck_landing_anuncio_visible
        CHECK (
            NOT mostrar_anuncio
            OR (
                anuncio IS NOT NULL
                AND btrim(anuncio) <> ''
            )
        ),

    CONSTRAINT fk_landing_usuario
        FOREIGN KEY (id_usuario)
        REFERENCES unibite.usuarios(id_usuario)
        ON DELETE RESTRICT
        ON UPDATE NO ACTION
);

-- Seguridad del esquema.

REVOKE ALL ON unibite.configuracion_landing FROM PUBLIC;

ALTER TABLE unibite.configuracion_landing
    ENABLE ROW LEVEL SECURITY;

-- Configuracion inicial de UniBite.

INSERT INTO unibite.configuracion_landing (
    id_configuracion_landing,
    titulo_principal,
    subtitulo_principal,
    descripcion,
    anuncio,
    mostrar_anuncio,
    correo_contacto,
    id_usuario
)
VALUES (
    1,
    'Un buen antojo empieza cerca.',
    'El marketplace de tu campus',
    'Descubre los emprendimientos gastronomicos de tu comunidad universitaria.',
    NULL,
    FALSE,
    NULL,
    NULL
);

COMMIT;
