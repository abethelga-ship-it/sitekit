export function escapeHtml(value) {
    return value
        .replaceAll('&', '&amp;')
        .replaceAll('<', '&lt;')
        .replaceAll('>', '&gt;')
        .replaceAll('"', '&quot;');
}
export function plainParagraphs(value) {
    const blocks = value
        .trim()
        .split(/\n{2,}/)
        .map((block) => block.trim())
        .filter(Boolean);
    return blocks
        .map((block) => `<p>${escapeHtml(block).replaceAll('\n', '<br />')}</p>`)
        .join('\n');
}
export function metaDescription(value, max = 160) {
    const flat = value.replace(/\s+/g, ' ').trim();
    if (flat.length <= max)
        return flat;
    const cut = flat.slice(0, max - 1);
    const word = (cut.replace(/\s+\S*$/, '') || cut).replace(/[\s.,;:!?-]+$/, '');
    return `${word}…`;
}
export function isPresent(value) {
    if (value === null || value === undefined)
        return false;
    if (typeof value === 'string')
        return value.trim().length > 0;
    if (typeof value === 'number')
        return Number.isFinite(value);
    if (typeof value === 'boolean')
        return true;
    if (Array.isArray(value))
        return value.length > 0;
    return false;
}
function isHours(value) {
    return (Array.isArray(value) &&
        value.every((span) => typeof span === 'object' &&
            span !== null &&
            'day' in span &&
            'opens' in span &&
            'closes' in span));
}
export function displayValue(def, value) {
    if (!isPresent(value))
        return '';
    switch (def.type) {
        case 'number': {
            const unit = def.unit ? ` ${def.unit}` : '';
            return `${String(value)}${unit}`;
        }
        case 'boolean':
            return value === true ? 'Yes' : 'No';
        case 'stringList':
            return Array.isArray(value) ? value.map((item) => String(item)).join(', ') : String(value);
        case 'hours':
            if (!isHours(value))
                return '';
            return value.map((span) => `${span.day} ${span.opens}–${span.closes}`).join('; ');
        default:
            return String(value);
    }
}
const SAFE_LINK = /^(https?:\/\/|\/|#)/i;
function inline(source) {
    let html = escapeHtml(source);
    html = html.replace(/`([^`]+)`/g, (_match, code) => `<code>${code}</code>`);
    html = html.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label, href) => {
        const decoded = href
            .replaceAll('&amp;', '&')
            .replaceAll('&lt;', '<')
            .replaceAll('&gt;', '>')
            .replaceAll('&quot;', '"');
        if (!SAFE_LINK.test(decoded))
            return label;
        const safeHref = escapeHtml(decoded);
        const external = decoded.startsWith('http');
        const rel = external ? ' rel="noopener noreferrer"' : '';
        const target = external ? ' target="_blank"' : '';
        return `<a href="${safeHref}"${rel}${target}>${label}</a>`;
    });
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/(^|[^\*])\*([^*]+)\*/g, '$1<em>$2</em>');
    return html;
}
function splitTableRow(line) {
    return line
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((cell) => cell.trim());
}
function isTableSeparator(line) {
    const trimmed = line.trim();
    if (!trimmed.includes('|'))
        return false;
    const cells = splitTableRow(trimmed);
    return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}
/**
 * A small Markdown subset: headings, paragraphs, lists, GFM pipe tables, fenced code, links, emphasis.
 * Raw HTML is escaped. Non-http(s) links are left as text.
 */
export function renderMarkdown(source) {
    const lines = source.replaceAll('\r\n', '\n').split('\n');
    const blocks = [];
    let index = 0;
    while (index < lines.length) {
        const line = lines[index] ?? '';
        if (line.trim() === '') {
            index += 1;
            continue;
        }
        if (line.startsWith('```')) {
            const code = [];
            index += 1;
            while (index < lines.length && !(lines[index] ?? '').startsWith('```')) {
                code.push(lines[index] ?? '');
                index += 1;
            }
            if (index < lines.length)
                index += 1;
            blocks.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
            continue;
        }
        if (line.trim().startsWith('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1] ?? '')) {
            const headers = splitTableRow(line);
            index += 2;
            const bodyRows = [];
            while (index < lines.length && (lines[index] ?? '').trim().startsWith('|')) {
                bodyRows.push(splitTableRow(lines[index] ?? ''));
                index += 1;
            }
            const thead = `<thead><tr>${headers.map((cell) => `<th scope="col">${inline(cell)}</th>`).join('')}</tr></thead>`;
            const tbody = bodyRows
                .map((cells) => {
                const rendered = headers
                    .map((label, col) => {
                    const raw = cells[col] ?? '';
                    const dataLabel = escapeHtml(label);
                    if (col === 0)
                        return `<th scope="row" data-label="${dataLabel}">${inline(raw)}</th>`;
                    return `<td data-label="${dataLabel}">${inline(raw)}</td>`;
                })
                    .join('');
                return `<tr>${rendered}</tr>`;
            })
                .join('');
            blocks.push(`<table class="sk-table hg-table">${thead}<tbody>${tbody}</tbody></table>`);
            continue;
        }
        const heading = /^(#{1,3})\s+(.+)$/.exec(line);
        if (heading?.[1] && heading[2]) {
            const level = heading[1].length + 1;
            blocks.push(`<h${level}>${inline(heading[2].trim())}</h${level}>`);
            index += 1;
            continue;
        }
        if (/^[-*]\s+/.test(line)) {
            const items = [];
            while (index < lines.length && /^[-*]\s+/.test(lines[index] ?? '')) {
                items.push(`<li>${inline((lines[index] ?? '').replace(/^[-*]\s+/, ''))}</li>`);
                index += 1;
            }
            blocks.push(`<ul>${items.join('')}</ul>`);
            continue;
        }
        if (/^\d+\.\s+/.test(line)) {
            const items = [];
            while (index < lines.length && /^\d+\.\s+/.test(lines[index] ?? '')) {
                items.push(`<li>${inline((lines[index] ?? '').replace(/^\d+\.\s+/, ''))}</li>`);
                index += 1;
            }
            blocks.push(`<ol>${items.join('')}</ol>`);
            continue;
        }
        const paragraph = [];
        while (index < lines.length) {
            const next = lines[index] ?? '';
            if (next.trim() === '' ||
                next.startsWith('```') ||
                next.startsWith('#') ||
                (next.trim().startsWith('|') && index + 1 < lines.length && isTableSeparator(lines[index + 1] ?? '')) ||
                /^[-*]\s+/.test(next) ||
                /^\d+\.\s+/.test(next)) {
                break;
            }
            paragraph.push(next);
            index += 1;
        }
        blocks.push(`<p>${inline(paragraph.join(' '))}</p>`);
    }
    return blocks.join('\n');
}
export function safeJsonLd(value) {
    return JSON.stringify(value).replaceAll('<', '\\u003c');
}
//# sourceMappingURL=text.js.map