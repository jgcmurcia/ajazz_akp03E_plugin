# Tests only. lxml supplies the tree of the fixture and the real inspector.
from lxml import html
import json,sys
def node(e):
    return {'tag':e.tag,'attrs':dict(e.attrib),'text':e.text or '', 'kids':[node(c) for c in e if isinstance(c.tag,str)]}
print(json.dumps(node(html.document_fromstring(sys.stdin.buffer.read().decode('utf-8')))))
