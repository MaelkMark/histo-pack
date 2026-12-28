"""Apply reviewed edits on a pinned, edge-matched layer, retaining raw records."""
from collections import defaultdict
from datetime import date, timedelta


def dissolve(rings):
    """XOR exact boundary segments. Only for audited, already noded input.
    Adjacent parts merge; toggling a contained region cuts it out.
    Never interpolate new edges or snap nearby but different boundaries.
    """
    edges = set()
    for ring in rings:
        for a,b in zip(ring,ring[1:]):
            if a!=b:
                edge=tuple(sorted((tuple(a),tuple(b))))
                edges.symmetric_difference_update([edge])
    # Clipping can leave a backtracked line along the viewport edge.
    # Split coincident axis-aligned segments at existing vertices before cancellation.
    axes=defaultdict(set)
    for a,b in edges:
        for i in (0,1):
            if a[i]==b[i]:
                axes[i,a[i]].update((a,b))
    for a,b in list(edges):
        for i in (0,1):
            if a[i]==b[i]:
                points=sorted(p for p in axes[i,a[i]] if a<=p<=b)
                edges.symmetric_difference_update([(a,b)])
                edges.symmetric_difference_update(zip(points,points[1:]))
    graph=defaultdict(set)
    for a,b in edges:
        graph[a].add(b)
        graph[b].add(a)
    if not graph or any(len(n)!=2 for n in graph.values()):
        raise ValueError('Ambiguous correction boundary; review source topology')
    result=[]
    while graph:
        start=min(graph)
        path=[start]
        point=start
        while True:
            other=min(graph[point])
            graph[point].remove(other)
            graph[other].remove(point)
            if not graph[point]:
                del graph[point]
            path.append(other)
            if other==start:
                del graph[start]
                break
            point=other
        result.append(tuple(path))
    return result


def shift(day,n):
    return (date.fromisoformat(day)+timedelta(days=n)).isoformat()


def adjust(layer,rules):
    raw=layer['records']
    rings=layer['rings']
    lookup={tuple(map(tuple,r)):i for i,r in enumerate(rings)}

    def find(ref,day):
        key,_,when=ref.partition('@')
        when=when or day
        found=[i for i,r in enumerate(raw) if r['id']==key and r['first']<=when<=r['last']]
        if len(found)!=1:
            raise ValueError(f'Expected exactly one {key} shape on {when}')
        return found[0]

    def combine(indices):
        if len(indices)==1:
            return raw[indices[0]]['rings']
        paths=dissolve(rings[j] for i in indices for j in raw[i]['rings'])
        for path in paths:
            if path not in lookup:
                lookup[path]=len(rings)
                rings.append(path)
        return [lookup[path] for path in paths]

    rows=list(raw)
    for rule in rules:
        start,end=rule['first'],rule['last']
        if not layer['first']<=start<=end<=layer['last']:
            raise ValueError('Correction outside configured dates')
        for key,refs in rule['replace'].items():
            remaining=[]
            for row in rows:
                if row['id']!=key or row['last']<start or row['first']>end:
                    remaining.append(row)
                    continue
                if 'edit' in row:
                    raise ValueError(f'Overlapping corrections for {key}')
                if row['first']<start:
                    remaining.append(dict(row,last=shift(start,-1)))
                if row['last']>end:
                    remaining.append(dict(row,first=shift(end,1)))
            rows=remaining
            if not refs:
                find(key,start)
                continue
            # Re-evaluate the live operands at every source change within the edit.
            cuts={start,shift(end,1)}
            for r in raw:
                if r['id'] in refs:
                    cuts.update(t for t in (r['first'],shift(r['last'],1)) if start<t<=end)
            cuts=sorted(cuts)
            for day,stop in zip(cuts,cuts[1:]):
                inputs=[find(ref,day) for ref in refs]
                base=raw[inputs[0]]
                if base['id']!=key:
                    raise ValueError('First operand must identify the resulting country')
                rows.append(dict(base,first=day,last=shift(stop,-1),rings=combine(inputs),
                                 edit=rule['id'],inputs=sorted(set(inputs))))
    layer['adjusted']=sorted(rows,key=lambda r:(r['code'],r['first']))
