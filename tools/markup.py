"""Parse the histo-pack Markdown subset into inert, line-addressable data."""
import re

LINK = re.compile(r'\[\[(event|term|person|country|url):([^\[\]|\s]+)\|([^\[\]|]+)\]\]')
TOKEN = re.compile(LINK.pattern + r'|\*\*([^*]+)\*\*|\*([^*]+)\*|\[\[|\]\]')
# The event a textbook paragraph is about, written before its text.
ANCHOR = re.compile(r'\{event:([a-z0-9-]+)\}\s*')
EMBED = re.compile(r'!\[\[(figure|table|chart|battle-map|family-tree|document|quiz|remember):([a-z0-9-]+)\]\]')


def inline(text, line, error):
    result = []
    pos = 0
    for match in TOKEN.finditer(text):
        if match.start() > pos:
            result.append(text[pos:match.start()])
        kind, target, label, strong, emphasis = match.groups()
        if kind and label.strip():
            result.append(dict(kind=kind, target=target, text=label, line=line))
        elif strong or emphasis:
            result.append(dict(kind='strong' if strong else 'em', text=strong or emphasis))
        else:
            error(line, 'LINK_SYNTAX', 'Malformed link', 'Use [[person:id|visible name]].')
        pos = match.end()
    if pos < len(text):
        result.append(text[pos:])
    return result


def cells(row):
    # A link label separator is not a table column separator.
    fields = ['']
    for part in re.split(r'(\[\[.*?\]\]|\|)', row[1:-1]):
        if part == '|':
            fields.append('')
        else:
            fields[-1] += part
    return [s.strip() for s in fields]


def parse(lines, error):
    blocks = []
    i = 0
    while i < len(lines):
        line = i + 2  # first file line is metadata
        text = lines[i].strip()
        i += 1
        if not text:
            continue
        if text.startswith('![['):
            match = EMBED.fullmatch(text)
            if match:
                blocks.append(dict(type='embed', kind=match[1], target=match[2], line=line))
            else:
                error(line, 'EMBED_SYNTAX', 'Invalid embed', 'Use ![[figure:id]] on its own line.')
        elif text.startswith('|'):
            rows = [text]
            while i < len(lines) and lines[i].strip().startswith('|'):
                rows.append(lines[i].strip())
                i += 1
            matrix = [cells(row) for row in rows]
            if (len(rows)<3 or not all(row.endswith('|') for row in rows)
                    or any(len(row)!=len(matrix[0]) for row in matrix)
                    or not all(re.fullmatch(r':?-{3,}:?', c) for c in matrix[1])):
                error(line, 'TABLE', 'Invalid table', 'Use a header, | --- | divider and equal-width rows.')
                continue
            blocks.append(dict(type='table', line=line, rows=[
                [inline(c,line+j,error) for c in row] for j,row in enumerate(matrix) if j!=1]))
        elif text.startswith('## '):
            blocks.append(dict(type='heading', line=line, parts=inline(text[3:],line,error)))
        else:
            anchor = ANCHOR.match(text)
            if anchor:
                text = text[anchor.end():]
            parts = inline(text,line,error)
            while i < len(lines):
                extra = lines[i].strip()
                if not extra or extra.startswith(('|','## ','![[')):
                    break
                # A marker on its own line needs no space before the text.
                parts.extend([*([' '] if parts else []), *inline(extra,i+2,error)])
                i += 1
            if any(isinstance(part,str) and '{event:' in part for part in parts) or not parts:
                error(line, 'ANCHOR', 'Misplaced or empty event marker', 'Put {event:id} at the start of the paragraph it describes.')
            block = dict(type='paragraph',line=line,parts=parts)
            if anchor:
                block['event'] = anchor[1]
            blocks.append(block)
    return blocks


def links(block):
    fields = [block.get('parts', [])]
    for row in block.get('rows', []):
        fields.extend(row)
    for parts in fields:
        for part in parts:
            if isinstance(part,dict) and 'target' in part:
                yield part
