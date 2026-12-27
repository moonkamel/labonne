import os,sys
from outils import Plan
PLANS=[]; a=0
for x in os.environ['SC'].split(): n,t,d=(x.split(':')+['.2','11'])[:3]; PLANS.append(Plan(a,float(d),n,float(t),1,None)); a+=float(d)
