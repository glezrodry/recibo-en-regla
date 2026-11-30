# ReciboEnRegla

**Verificador ciudadano de recibos de sueldo, paritarias e indemnizaciones para Argentina.**  
Aplicación web progresiva (**PWA**), *mobile-first* y *offline-first* que ejecuta todos los cálculos, lecturas de PDF/OCR e historial íntegramente en el navegador del usuario, sin enviar datos personales ni recibos a servidores externos.

---

## Funcionalidades principales

* **Verificación de recibos por Convenio Colectivo (CCT):** Compara sueldo básico, antigüedad, presentismo, sumas no remunerativas, horas extras (50% / 100%) y retenciones frente a **13 convenios y regímenes vigentes a noviembre de 2026** (**Comercio CCT 130/75**, **UOCRA CCT 76/75**, **UTHGRA CCT 389/04**, **Sanidad FATSA CCT 122/75**, **Metalúrgicos UOM CCT 260/75**, **Camioneros CCT 40/89**, **Encargados de Edificios SUTERH CCT 589/10**, **UTEDYC CCT 804/23**, **SMATA CCT 27/88**, **Alimentación FTIA CCT 244/94**, **Seguridad Privada UPSRA CCT 507/07**, **Bancarios CCT 18/75** y **Casas Particulares Ley 26.844**).
* **Importación abierta de convenios (JSON):** Permite cargar e incorporar nuevos CCT en formato JSON validados localmente mediante esquema estricto (**Valibot**).
* **Lectura local de recibos (PDF e imagen):** Extrae rubros desde recibos electrónicos en PDF (`pdfjs-dist`) o fotografías de recibos en papel mediante OCR en español (`tesseract.js`), cargados bajo demanda en el navegador.
* **Conversor neto-a-bruto y registro mixto:** Estima la remuneración bruta desde el neto de bolsillo y contempla montos percibidos fuera de recibo.
* **Simulador de liquidación final e indemnización:** Calcula indemnización por antigüedad (**Art. 245 LCT**), preaviso, integración mes de despido, SAC proporcional y vacaciones no gozadas conforme a la **Ley N° 20.744**, **Ley Bases N° 27.742** y **Ley de Modernización Laboral N° 27.802** (período de prueba ampliado según dotación y CCT, promedio de variables 6/12 meses, tope convencional, piso CSJN *Vizzoti* y comparativa con Fondo de Cese Laboral).
* **Comparador de poder adquisitivo vs. IPC (INDEC):** Consulta la serie oficial **IPC Nivel General Nacional** (`148.3_INIVELNAL_DICI_M_26`) desde la API pública de Series de Tiempo (`apis.datos.gob.ar`), con respaldo offline integrado.
* **Historial local y exportación PDF:** Persiste verificaciones y simulaciones en **IndexedDB** (`Dexie.js`) y genera informes descargables en PDF (`jsPDF`).

---

## Privacidad y arquitectura

* **Procesamiento 100% en el dispositivo:** Ningún recibo, monto salarial, fecha laboral o archivo adjunto se transmite a servidores propios ni de terceros (Ley N° 25.326 de Protección de Datos Personales).
* **Funcionamiento sin conexión (PWA):** Service Worker con caché de interfaz, escalas paritarias e índice IPC de respaldo para operar sin señal o con datos móviles limitados.
* **Precisión decimal:** Todos los importes y porcentajes se calculan con aritmética decimal exacta (`decimal.js`) para evitar errores de punto flotante.

---

## Stack tecnológico

| Capa | Tecnología |
| :--- | :--- |
| **Interfaz y reactividad** | Svelte 5 + TypeScript (`strict`) |
| **Empaquetado y PWA** | Vite 8 + `vite-plugin-pwa` (Workbox) |
| **Estilos e íconos** | Tailwind CSS v4 + `@lucide/svelte` |
| **Cálculo y validación** | `decimal.js` + `valibot` |
| **Lectura y exportación local** | `pdfjs-dist`, `tesseract.js`, `jspdf` (carga diferida) |
| **Almacenamiento offline** | IndexedDB vía `dexie` |
| **Pruebas unitarias** | Vitest |

---

## Inicio rápido

Requisitos: **Node.js 20+** y **npm**.

```bash
# 1. Instalar dependencias
npm install

# 2. Iniciar servidor de desarrollo (http://localhost:3000)
npm run dev

# 3. Ejecutar pruebas unitarias y chequeo de tipos
npm test
npm run lint

# 4. Compilar versión de producción
npm run build
```

---

## Estructura del proyecto

```text
├── public/                     # Íconos PWA y recursos estáticos
├── src/
│   ├── lib/
│   │   ├── calc/               # Motores puros (recibos, Art. 245, IPC, Decimal.js)
│   │   ├── components/         # Componentes de interfaz Svelte 5
│   │   ├── data/               # Catálogo CCT y serie IPC de respaldo offline
│   │   ├── parsers/            # Lectores locales PDF.js, OCR Tesseract y texto
│   │   ├── schemas/            # Esquema Valibot para convenios CCT
│   │   ├── services/           # API INDEC, IndexedDB (Dexie) y exportador PDF
│   │   └── state/              # Estado reactivo con Runes (.svelte.ts)
│   ├── App.svelte
│   ├── app.css
│   └── main.ts
├── tests/
│   └── payroll.test.ts         # Casos de prueba de convenios, liquidación e IPC
├── LICENSE
└── README.md
```

---

## Cómo contribuir con nuevos convenios (CCT)

Las escalas salariales siguen el esquema definido en `src/lib/schemas/cct-schema.ts` y se alojan en `src/lib/data/cct-scales.json`. Para sumar o actualizar un convenio:

1. Verificá los importes oficiales vigentes en el [Buscador de Convenios Colectivos de Trabajo](https://www.argentina.gob.ar/trabajo/buscadorcct).
2. Agregá o actualizá la entrada correspondiente respetando la estructura de categorías, zonas y porcentajes.
3. Ejecutá `npm test` y `npm run lint` antes de abrir un Pull Request.

---

## Fuentes de datos abiertas

* **Convenios Colectivos de Trabajo:** Secretaría de Trabajo, Empleo y Seguridad Social (`argentina.gob.ar/trabajo/buscadorcct`).
* **Índice de Precios al Consumidor (IPC):** API de Series de Tiempo de Datos Argentina (`apis.datos.gob.ar`, serie `148.3_INIVELNAL_DICI_M_26`).

---

## Licencia

Distribuido bajo licencia **MIT**. Consultá el archivo [`LICENSE`](LICENSE) para más detalles.

---

## Aviso legal

**ReciboEnRegla** es una herramienta ciudadana informativa de código abierto. Los resultados obtenidos son orientativos y se basan en escalas paritarias públicas, índices oficiales del INDEC y normativa laboral vigente (LCT N° 20.744, Ley N° 27.742 y Ley N° 27.802); **no constituyen asesoramiento jurídico ni contable profesional**.
