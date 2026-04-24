# Materia SEO Assistant

**Herramienta local de SEO para Materia · Insumos Pasteleros**

---

## ¿Qué es esta herramienta?

Es una aplicación de escritorio para macOS que te ayuda a mejorar el posicionamiento orgánico (SEO) de tu tienda Tiendanube en Google.

Funciona completamente en tu computadora. No necesita internet para funcionar (solo cuando sincroniza datos con Tiendanube o Google).

---

## ¿Qué hace?

### Fase 1 — Auditoría y sugerencias
- Se conecta a tu tienda Tiendanube
- Lee todos tus productos, categorías y configuración de la tienda
- Detecta problemas de SEO: títulos faltantes, descripciones vacías, imágenes sin texto alternativo, y más
- Genera sugerencias de mejora listas para revisar
- Permite exportar un informe CSV

### Fase 2 — Aplicar cambios de forma controlada
- Mostrá cada cambio propuesto antes de aplicarlo
- Podés aprobar o rechazar cada sugerencia individualmente
- Modo "dry-run" (modo de prueba): ves qué pasaría sin aplicar nada
- Crea un respaldo automático antes de cada cambio
- Podés revertir a cualquier estado anterior

### Fase 3 — Google
- Se conecta a Google Search Console
- Envía tu sitemap a Google
- Analiza qué consultas generan tráfico
- Detecta páginas con bajo CTR
- Diagnostica por qué "Materia insumos pasteleros" puede no aparecer en Google
- Lista de verificación para Google Business Profile

---

## ¿Qué NO hace?

- ❌ NO activa Google Ads ni ninguna publicidad paga
- ❌ NO cobra ni activa suscripciones automáticamente
- ❌ NO publica nada sin tu aprobación previa
- ❌ NO envía tus datos a ningún servidor externo
- ❌ NO realiza cambios sin que vos lo apruebes

---

## Requisitos previos

Antes de instalar, necesitás tener instalado en tu Mac:

1. **Node.js** (versión 18 o superior)
   - Ir a: https://nodejs.org
   - Descargar la versión "LTS" (la recomendada)
   - Ejecutar el instalador y seguir los pasos
   - Para verificar: abrir Terminal y escribir `node --version`

2. **Git** (probablemente ya lo tenés si usás Mac)
   - Para verificar: abrir Terminal y escribir `git --version`
   - Si no lo tenés, macOS va a pedirte instalarlo automáticamente

---

## Cómo descargar el proyecto

Abrí Terminal y ejecutá estos comandos uno por uno:

```bash
cd ~/Desktop
git clone https://github.com/joacodl/agente-posicionamiento-web.git materia-seo
cd materia-seo
```

---

## Cómo instalar las dependencias

Dentro de la carpeta del proyecto, ejecutá:

```bash
npm install
```

Esto puede tardar unos minutos la primera vez. Es normal.

Si ves un mensaje sobre "rebuild" al final, es correcto — estamos preparando una base de datos local.

---

## Cómo configurar las credenciales

### 1. Crear el archivo de configuración

```bash
cp .env.example .env
```

### 2. Obtener credenciales de Tiendanube

1. Ir a tu panel de administración de Tiendanube
2. Clic en tu nombre (arriba a la derecha)
3. "Mi cuenta" → "Credenciales API"
4. Copiar el **Store ID** y el **Access Token**
5. Abrir el archivo `.env` con cualquier editor de texto
6. Reemplazar los valores correspondientes

```
TIENDANUBE_STORE_ID=123456
TIENDANUBE_ACCESS_TOKEN=tu_token_aqui
```

### 3. Configurar Google (opcional — se puede hacer después desde la app)

Para conectar Google Search Console necesitás crear credenciales gratuitas en Google Cloud:

1. Ir a https://console.cloud.google.com
2. Crear un proyecto nuevo (dale el nombre que quieras)
3. Ir a "APIs y servicios" → "Habilitar APIs y servicios"
4. Buscar "Google Search Console API" → Habilitar
5. Ir a "Credenciales" → "Crear credenciales" → "ID de cliente OAuth 2.0"
6. Tipo de aplicación: **Aplicación de escritorio**
7. Copiar el **Client ID** y el **Client Secret**
8. Pegarlos en el archivo `.env`:

```
GOOGLE_CLIENT_ID=tu_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-tu_secret
```

**Nota:** Google Cloud es completamente gratuito para este uso. No activa ningún cargo.

### 4. Clave de IA (opcional)

Si querés sugerencias SEO generadas por inteligencia artificial:

1. Ir a https://console.anthropic.com
2. Crear una cuenta y agregar un método de pago
3. Obtener una clave API
4. **Costo estimado:** ~$0.20 USD para analizar 200 productos (muy bajo)
5. Podés poner un límite de gasto mensual en console.anthropic.com

```
ANTHROPIC_API_KEY=sk-ant-tu_clave_aqui
```

Si no querés usar IA, dejá esta línea vacía o no la completes. La herramienta funciona perfectamente sin esto.

---

## Cómo ejecutar la aplicación en modo desarrollo

Para usar la aplicación mientras estás desarrollando o aprendiendo:

```bash
npm run dev
```

Esto abre:
- La aplicación de escritorio (ventana de la app)
- Herramientas de desarrollo (para ver errores técnicos si los hay)

---

## Cómo construir la aplicación para macOS (.app)

Este proceso genera la aplicación final que podés usar sin necesidad de terminal.

**Paso 1:** Asegurarse de que todo funciona en modo desarrollo primero

**Paso 2:** Construir la aplicación

```bash
npm run build:mac
```

Esto puede tardar unos minutos.

**Paso 3:** La aplicación se genera en la carpeta `dist-app/`

Vas a encontrar:
- `dist-app/Materia SEO Assistant-1.0.0.dmg` — instalador (para compartir o reinstalar)
- `dist-app/mac/Materia SEO Assistant.app` — la aplicación directamente

**Paso 4:** Instalar la aplicación

- Abrir el archivo `.dmg`
- Arrastrar "Materia SEO Assistant" a la carpeta Aplicaciones
- Abrir desde el Launchpad o Aplicaciones

**Nota:** Como la aplicación no está firmada por Apple, la primera vez que la abras puede pedirte que confirmes que la querés abrir. Ir a Ajustes del Sistema → Privacidad y Seguridad → clic en "Abrir de todas formas".

---

## Primer inicio — Asistente de configuración

La primera vez que abras la aplicación, un asistente te va a guiar paso a paso:

1. **Bienvenida** — Explicación de qué hace la herramienta
2. **Conectar Tiendanube** — Pegás tu Store ID y Access Token
3. **Google (opcional)** — Podés conectar ahora o hacerlo después
4. **IA (opcional)** — Podés agregar tu clave o saltear
5. **Inicio** — La app sincroniza tu tienda y ejecuta la primera auditoría

---

## Cómo usar la aplicación

### Dashboard (Inicio)
Al abrir la aplicación, ves un resumen con:
- Puntaje SEO promedio de tu tienda
- Cantidad de productos con problemas
- Productos sin título SEO
- Acciones prioritarias recomendadas

**Sincronizar tienda:** Hacé clic en "Sincronizar tienda" para traer los últimos datos de Tiendanube.

**Ejecutar auditoría:** Hacé clic en "Ejecutar auditoría" para analizar todos los productos y generar el reporte.

---

### Productos

1. Ver la lista completa de productos con su puntaje SEO
2. Filtrar por: todos / con problemas / sin título / sin descripción / sin imágenes
3. Hacer clic en un producto para ver el detalle completo
4. Ver los problemas detectados y las sugerencias

**Para generar sugerencias:**
- Clic en "Sugerencias automáticas" (basadas en reglas, sin IA, gratis)
- O clic en "Sugerencias con IA" (requiere clave de Anthropic)

**Para aprobar o rechazar:**
- Ir a la pestaña "Sugerencias"
- Revisar cada sugerencia (verás el valor actual vs. el propuesto)
- Clic en "Aprobar" o "Rechazar"
- Las aprobadas pasan a "Cambios pendientes"

---

### Cambios pendientes

Esta sección muestra todos los cambios que aprobaste y están listos para aplicarse.

**Modo de prueba (dry-run):**
- Cuando está activado (por defecto), los cambios NO se aplican a tu tienda
- Podés ver exactamente qué cambiaría sin riesgo
- Para aplicar cambios reales, desactivá el switch "Modo prueba"

**Aplicar cambios:**
1. Desactivar modo prueba
2. Seleccionar los cambios que querés aplicar (o "Aplicar todos")
3. La app crea un respaldo automático
4. Aplica los cambios a Tiendanube
5. Registra todo en el historial

---

### Exportar CSV

En la sección Productos, hacé clic en "Exportar CSV" para descargar un archivo con:
- ID y nombre de cada producto
- Puntaje SEO actual
- Título SEO y meta descripción actuales
- Lista de problemas detectados

---

### Respaldos

Los respaldos se crean automáticamente antes de cada cambio aplicado.

También podés crear uno manual en cualquier momento:
1. Ir a Respaldos
2. Clic en "Crear respaldo"

**Para restaurar un respaldo:**
1. Ir a Respaldos
2. Clic en "Restaurar" en el respaldo deseado
3. Confirmar la acción

Esto devuelve los datos de productos, categorías y tienda al estado del respaldo.

---

### Google Search Console

Para conectar:
1. Ir a Configuración → Google
2. Ingresar tu Client ID y Client Secret (ver instrucciones de setup de Google arriba)
3. Ir a "Search Console"
4. Clic en "Conectar con Google"
5. Se abrirá una ventana del navegador para autorizar
6. Después de autorizar, seleccionar tu propiedad (URL de la tienda)

Una vez conectado podés:
- Ver clics, impresiones, CTR y posición
- Ver qué consultas generan tráfico
- Detectar páginas con bajo CTR
- Enviar el sitemap a Google
- Diagnosticar búsquedas de marca ("Materia insumos pasteleros")

---

### Google Business Profile

Si podés conectar la API (requiere aprobación de Google), podés ver los datos de tu local.

Si no podés conectar la API, usá la **Lista de verificación** integrada para ir marcando manualmente qué tenés optimizado en tu perfil de Google Business.

---

## Sistema de seguridad y respaldos

### Antes de cada cambio
- Se crea automáticamente un respaldo completo
- El cambio se registra en el historial con valor anterior y nuevo

### Restaurar
- Cualquier respaldo se puede restaurar con un clic
- Al restaurar, se crea otro respaldo del estado actual antes de sobrescribir

### Qué se guarda en los respaldos
- Todos los productos con su información SEO
- Todas las categorías
- Información de la tienda
- Los archivos se guardan en tu Mac en: `~/Library/Application Support/materia-seo-assistant/backups/`

---

## Mantenimiento

### Actualizar la aplicación

```bash
cd ~/Desktop/materia-seo
git pull
npm install
npm run build:mac
```

---

## Errores comunes y cómo resolverlos

### "No se pudo conectar a Tiendanube"
- Verificar que el Store ID y el Access Token sean correctos
- Verificar que el token no haya expirado (Tiendanube a veces los renueva)
- Ir al panel de Tiendanube y generar un nuevo token

### "Error al compilar native modules" al instalar
- Ejecutar: `npm run rebuild`
- Si sigue fallando, asegurarse de tener Xcode Command Line Tools: `xcode-select --install`

### La aplicación no abre en macOS (error de seguridad)
- Ir a Ajustes del Sistema → Privacidad y Seguridad
- Buscar el mensaje sobre "Materia SEO Assistant"
- Clic en "Abrir de todas formas"

### "Google no autorizó la aplicación"
- Verificar que el Client ID y Client Secret estén correctos
- Asegurarse de haber seleccionado "Aplicación de escritorio" al crear las credenciales
- Verificar que la Search Console API esté habilitada en Google Cloud

### Los datos no se actualizan
- Hacer clic en "Sincronizar tienda" en el Dashboard
- Luego "Ejecutar auditoría" para actualizar los puntajes

---

## Preguntas frecuentes

**¿Esta herramienta gasta dinero automáticamente?**
No. Ninguna función activa pagos automáticos. La única función que puede generar un pequeño costo es "Sugerencias con IA", pero solo cuando vos la activás, y con costos muy bajos ($0.001 por producto).

**¿Mis datos se suben a algún servidor?**
No. Todos los datos se guardan localmente en tu Mac. Solo se hacen llamadas a las APIs de Tiendanube y Google, igual que hace tu navegador cuando abrís el panel de administración.

**¿Qué pasa si cierro la app con cambios pendientes?**
Los cambios aprobados quedan guardados en la base de datos local. Al volver a abrir la app, siguen ahí esperando que los apliques.

**¿Puedo instalar la app en otra computadora?**
Sí. Seguí los mismos pasos de instalación. Los datos (productos sincronizados, historial, respaldos) son locales a cada computadora.

**¿Cuánto tiempo tarda la primera sincronización?**
Depende de la cantidad de productos. Para 200 productos tarda aproximadamente 1-2 minutos.

---

## Sobre la seguridad SEO

Esta herramienta sigue prácticas de SEO éticas (white-hat SEO):

- Mejora contenido real, no crea contenido falso
- No hace keyword stuffing (relleno de palabras clave)
- No crea páginas engañosas
- No manipula reseñas
- Todas las mejoras están orientadas a describir mejor los productos reales

---

*Herramienta desarrollada para uso exclusivo de Materia · Insumos Pasteleros, Martínez, Buenos Aires, Argentina.*
