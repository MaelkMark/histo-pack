"""Optional year bands and category ordering for the offline viewer."""
def validate_scale(config, report):
    def error(reason, fix):
        report('topic.json',1,'TIMELINE',reason,fix)
    if not isinstance(config,dict):
        error('Invalid timeline','Use an object with first and last years.')
        return
    first,last = config.get('first'),config.get('last')
    year = lambda v: type(v) is int and v!=0 and abs(v)<=999999
    if not year(first) or not year(last) or first>last:
        error('Invalid timeline bounds','Use ordered integer years, excluding zero.')
        return
    for key in config.keys()-{'first','last','periods','categories','focus','ticks'}:
        error('Unknown timeline field: '+key,'Remove the unknown field.')
    cats = config.get('categories',[])
    if not isinstance(cats,list) or not all(isinstance(s,str) and s.strip() for s in cats) or len(set(cats))!=len(cats):
        error('Invalid category order','Use a list of unique category names.')
    ticks = config.get('ticks')
    if 'ticks' in config and not (isinstance(ticks,list) and ticks
            and all(year(t) and first<=t<=last for t in ticks) and ticks==sorted(set(ticks))):
        error('Invalid ticks','Provide unique increasing years within the timeline.')
    periods = config.get('periods',[])
    if not isinstance(periods,list):
        error('Invalid periods','Use a list of [start year, label] pairs.')
        return
    previous = first-1
    for band in periods:
        if not (isinstance(band,list) and len(band)==2 and year(band[0]) and previous<band[0]<=last
                and isinstance(band[1],str) and band[1].strip()):
            error('Invalid period','List [year, label] pairs chronologically within the timeline.')
            break
        previous = band[0]
    focus = config.get('focus')
    if 'focus' in config and not (isinstance(focus,list) and len(focus)==2 and all(map(year,focus))
                                  and first<=focus[0]<=focus[1]<=last):
        error('Invalid focus','Use two ordered years within the timeline.')
