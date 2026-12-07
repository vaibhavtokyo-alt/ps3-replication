"""Builds docs/data/site_data.js for the Fergie Time website (PS4).

Uses the authors' match-level data (ps3-replication/data/for_analysis.dta) and the
paper's sample rules: one-goal games at 90:00, dropping the 5% with the longest
single interruption. All regressions: OLS with the paper's controls, home-team
fixed effects, standard errors clustered by home team.

Part 1 (paper check + chart):
  - checks the paper's main estimate (13.41, SE 1.65);
  - bias by league position, league and crowd for the chart.
Part 2 (the game model, our own extension, not in the paper):
  - home bias interacted with home and away final position, league, referee
    profile, empty stadium and attendance;
  - chance that the trailing side equalizes in stoppage time (logit on
    stoppage minutes and both teams' positions), for home and away sides;
  - typical stoppage time per league and season when the home team leads;
  - clubs and final positions per league and season.
Run from the repository root:  python ps4-website-code/prepare_site_data.py
Requires: pandas, numpy.
"""
import pandas as pd, numpy as np
# Run from the repository root:  python ps4-website-code/prepare_site_data.py
import os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
df=pd.read_stata(os.path.join(ROOT,'ps3-replication','data','for_analysis.dta'))
s=df[df.homelose_90.notna()].copy()
cut=s.loc[s.goaldiff_before_extra.isin([-1,1]),'longest_timeoff'].quantile(.95); s=s[s.longest_timeoff<cut].copy()
s['extra_pass_dist_losing']=s.extra_pass_dist_losing.fillna(0)
s['VAR']=s.VAR.astype(float)
def prof(r):
    if r.cl_dummy==1: return 'elite'
    if r.eu_dummy==1: return 'european'
    if r.referee_exp_domestic_season<=3: return 'newcomer'
    return 'domestic'
s=s[s.cl_dummy.notna()&s.eu_dummy.notna()&s.referee_exp_domestic_season.notna()].copy()
s['profile']=s.apply(prof,axis=1)
CTRL=['timeoff','cards','subs','fouls','goals','extra_pass_dist_losing','extra_time_goals','VAR','round']
def fe_ols(d, y, X, fe='hometeam_id', cluster='hometeam_id', extra_fe=None):
    d=d.dropna(subset=[y]+X).copy()
    Z=d[[y]+X].astype(float)
    if extra_fe is not None:
        D=pd.get_dummies(d[extra_fe],prefix=extra_fe,drop_first=True,dtype=float); Z=pd.concat([Z,D],axis=1)
    Zd=Z-Z.groupby(d[fe]).transform('mean')
    Xm=Zd.drop(columns=[y]).values; yv=Zd[y].values
    keep=np.where(Xm.std(0)>1e-12)[0]; names=[c for c in Zd.columns if c!=y]; names=[names[i] for i in keep]; Xm=Xm[:,keep]
    b=np.linalg.lstsq(Xm,yv,rcond=None)[0]; e=yv-Xm@b
    XtXi=np.linalg.pinv(Xm.T@Xm); g=d[cluster].values; meat=np.zeros((len(b),len(b)))
    for gg in np.unique(g):
        idx=g==gg; u=Xm[idx].T@e[idx]; meat+=np.outer(u,u)
    G=len(np.unique(g)); n,k=Xm.shape
    V=XtXi@meat@XtXi*(G/(G-1))*((n-1)/(n-k))   # reghdfe-style: FE nested in clusters not counted
    se=np.sqrt(np.diag(V)); return pd.DataFrame({'b':b,'se':se},index=names), n
# sanity check: Table 1 col 2 should give 13.41 (1.65)
t,n=fe_ols(s,'extratime_sec',['homelose_90']+CTRL)
print('check main:',t.loc['homelose_90'].round(2).to_dict(),'N',n)

# ---------- game model ----------
s['rank_c']=s.hometeam_rank-10.5
for p in ['newcomer','european','elite']:
    s['p_'+p]=(s.profile==p).astype(float); s['hl_'+p]=s.homelose_90*s['p_'+p]
s['hl_rank']=s.homelose_90*s.rank_c
s['hl_closed']=s.homelose_90*s.closed
for c in CTRL: s['cl_'+c]=s.closed*s[c]
X=['homelose_90','hl_rank','hl_newcomer','hl_european','hl_elite','hl_closed','rank_c','p_newcomer','p_european','p_elite','closed']+CTRL+['cl_'+c for c in CTRL]
g,n=fe_ols(s,'extratime_sec',X)
print(g.loc[['homelose_90','hl_rank','hl_newcomer','hl_european','hl_elite','hl_closed']].round(2), 'N',n)
print(s.profile.value_counts())

import json
coef={k:float(g.loc[k,'b']) for k in ['homelose_90','hl_rank','hl_newcomer','hl_european','hl_elite','hl_closed']}
cse={k:float(g.loc[k,'se']) for k in coef}
# ---- equalizer probability vs stoppage minutes (logistic, losing sample)
L=s[s.homelose_90==1].copy(); xm=L.extratime_sec.values/60; yv=(L.homegoal_extra>=1).astype(float).values
Xl=np.c_[np.ones_like(xm),xm]; w=np.zeros(2)
for _ in range(50):
    p=1/(1+np.exp(-Xl@w)); W=p*(1-p); w=w+np.linalg.solve(Xl.T@(Xl*W[:,None]),Xl.T@(yv-p))
win_given_eq=float((L.homegoal_extra>=2).sum()/(L.homegoal_extra>=1).sum())
print('logit',w.round(3),'| P(eq) at 4,5,6 min:',[round(float(1/(1+np.exp(-(w[0]+w[1]*m)))),3) for m in (4,5,6)],'| win|eq',round(win_given_eq,3))
bins=[(0,3),(3,4),(4,5),(5,6),(6,15)]
eqbins=[{'label':f'{a}–{b} min' if b<15 else f'{a}+ min','n':int(((xm>=a)&(xm<b)).sum()),'pct':round(100*float(yv[(xm>=a)&(xm<b)].mean()),1)} for a,b in bins]
# ---- baseline stoppage when home team is leading, by league
Wn=s[s.homelose_90==0]
base={lg.title():round(float(v),1) for lg,v in Wn.groupby('league').extratime_sec.mean().items()}; base['All']=round(float(Wn.extratime_sec.mean()),1)
# ---- clubs
allm=df.copy()
clubs=(allm.groupby(['hometeam_name','league']).agg(avg_rank=('hometeam_rank','mean'),seasons=('season','nunique'),best=('hometeam_rank','min')).reset_index())
clubs=clubs.sort_values(['league','avg_rank'])
club_list=[{'name':r.hometeam_name,'league':r.league.title(),'avg_rank':round(float(r.avg_rank),1),'seasons':int(r.seasons)} for r in clubs.itertuples()]
print('clubs',len(club_list), club_list[:3])
# ---- chart data: residual gap by rank group x league x crowd
base_t,_=fe_ols(s,'extratime_sec',CTRL)
Z=s[['extratime_sec']+CTRL].astype(float); Zd=Z-Z.groupby(s.hometeam_id).transform('mean')
resid=Zd.extratime_sec.values-Zd[CTRL].values@base_t.loc[CTRL,'b'].values
s['resid']=resid
groups=[(1,3,'1st–3rd'),(4,6,'4th–6th'),(7,10,'7th–10th'),(11,14,'11th–14th'),(15,20,'15th–20th')]
chart={}
for lg in ['All']+sorted(s.league.unique()):
    for crowd in ['all','fans','empty']:
        d=s if lg=='All' else s[s.league==lg]
        if crowd=='fans': d=d[d.closed==0]
        if crowd=='empty': d=d[d.closed==1]
        rows=[]
        for a,b,lab in groups:
            dd=d[(d.hometeam_rank>=a)&(d.hometeam_rank<=b)]
            l=dd[dd.homelose_90==1].resid; wv=dd[dd.homelose_90==0].resid
            if len(l)<15 or len(wv)<15: rows.append({'group':lab,'gap':None,'lo':None,'hi':None,'n':int(len(dd))}); continue
            gap=l.mean()-wv.mean(); se=np.sqrt(l.var()/len(l)+wv.var()/len(wv))
            rows.append({'group':lab,'gap':round(float(gap),1),'lo':round(float(gap-1.96*se),1),'hi':round(float(gap+1.96*se),1),'n':int(len(dd))})
        chart[f'{lg.title() if lg!="All" else "All"}|{crowd}']=rows
print(chart['All|all']); print(chart['All|empty'])
summary={'n_matches':int(len(s)),'avg_stoppage_leading':base['All'],'avg_stoppage_losing':round(float(L.extratime_sec.mean()),1),'eq_rate':round(100*float(yv.mean()),1),'win_rate':round(100*float((L.homegoal_extra>=2).mean()),2)}
profiles={'domestic':{'label':'Established domestic referee','desc':'4+ seasons in the top flight, no European matches','n':int((s.profile=='domestic').sum()),'b':0.0,'se':0.0},
 'newcomer':{'label':'Newcomer','desc':'In first 3 top-flight seasons','n':int((s.profile=='newcomer').sum()),'b':coef['hl_newcomer'],'se':cse['hl_newcomer']},
 'european':{'label':'European referee','desc':'Also officiates UEFA matches (not Champions League)','n':int((s.profile=='european').sum()),'b':coef['hl_european'],'se':cse['hl_european']},
 'elite':{'label':'Champions League referee','desc':"Officiates in Europe's top club competition",'n':int((s.profile=='elite').sum()),'b':coef['hl_elite'],'se':cse['hl_elite']}}
out={'coef':coef,'se':cse,'logit':[float(w[0]),float(w[1])],'win_given_eq':win_given_eq,'eq_bins':eqbins,'baseline':base,'clubs':club_list,'chart':chart,'summary':summary,'profiles':profiles,'n_model':int(n)}

# ================= Part 2: game model =================
import json
s['home_c']=s.hometeam_rank-10.5; s['away_c']=s.awayteam_rank-10.5
for p in ['newcomer','european','elite']:
    s['p_'+p]=(s.profile==p).astype(float); s['hl_'+p]=s.homelose_90*s['p_'+p]
ATT_MEAN=float((s.attendance[s.closed==0]/10).mean()); s['hl_att']=s.homelose_90*(1-s.closed)*(s.attendance/10-ATT_MEAN)
s['hl_home']=s.homelose_90*s.home_c; s['hl_away']=s.homelose_90*s.away_c; s['hl_closed']=s.homelose_90*s.closed
for c in CTRL: s['cl_'+c]=s.closed*s[c]
LG=['france','germany','italy','spain']
for l in LG: s['hl_'+l]=s.homelose_90*(s.league==l)
X=['homelose_90','hl_home','hl_away']+['hl_'+l for l in LG]+['hl_newcomer','hl_european','hl_elite','hl_closed','hl_att','home_c','away_c','p_newcomer','p_european','p_elite','closed']+CTRL+['cl_'+c for c in CTRL]
g,n=fe_ols(s,'extratime_sec',X)
KEYS=['homelose_90','hl_home','hl_away']+['hl_'+l for l in LG]+['hl_newcomer','hl_european','hl_elite','hl_closed','hl_att']
print(g.loc[KEYS].round(2),'N',n)
# equalizer logit: minutes + home rank + away rank
L=s[s.homelose_90==1].copy()
xm=L.extratime_sec.values/60; yv=(L.homegoal_extra>=1).astype(float).values
Xl=np.c_[np.ones_like(xm),xm,L.home_c.values,L.away_c.values]; w=np.zeros(4)
for _ in range(60):
    p=1/(1+np.exp(-Xl@w)); W=p*(1-p); H=Xl.T@(Xl*W[:,None]); w=w+np.linalg.solve(H,Xl.T@(yv-p))
p=1/(1+np.exp(-Xl@w)); W=p*(1-p); se=np.sqrt(np.diag(np.linalg.inv(Xl.T@(Xl*W[:,None]))))
print('logit coef',w.round(3),'se',se.round(3))

coef={k:float(g.loc[k,'b']) for k in KEYS}; cse={k:float(g.loc[k,'se']) for k in KEYS}
# league x season baseline stoppage (home team one goal ahead)
Wn=s[s.homelose_90==0]
base_ls={}
for (lg,se_),v in Wn.groupby(['league','season']).extratime_sec.agg(['mean','count']).iterrows():
    base_ls.setdefault(lg.title(),{})[str(se_)]=round(float(v['mean']),1)
print({k:list(v.items())[:2] for k,v in base_ls.items()})
# clubs per league x season with final rank
tab=(pd.concat([df[['league','season','hometeam_name','hometeam_rank']].rename(columns={'hometeam_name':'team','hometeam_rank':'rank'}),
                df[['league','season','awayteam_name','awayteam_rank']].rename(columns={'awayteam_name':'team','awayteam_rank':'rank'})])
       .dropna().groupby(['league','season','team'])['rank'].agg(lambda x: x.mode().iloc[0]).reset_index())
seasons={}
for (lg,se_),d in tab.groupby(['league','season']):
    seasons.setdefault(lg.title(),{})[str(se_)]=[{'name':r.team,'rank':int(r.rank)} for r in d.sort_values('rank').itertuples()]
print({k:{kk:len(vv) for kk,vv in v.items()} for k,v in seasons.items()}['Germany'])
Wn2=s[s.homelose_90==0]
xm=Wn2.extratime_sec.values/60; yv=(Wn2.awaygoal_extra>=1).astype(float).values
Xa=np.c_[np.ones_like(xm),xm,Wn2.home_c.values,Wn2.away_c.values]; wa=np.zeros(4)
for _ in range(60):
    p=1/(1+np.exp(-Xa@wa)); W=p*(1-p); H=Xa.T@(Xa*W[:,None]); wa=wa+np.linalg.solve(H,Xa.T@(yv-p))
away_wge=float((Wn2.awaygoal_extra>=2).sum()/max(1,(Wn2.awaygoal_extra>=1).sum()))
print('away logit',wa.round(3),'away win|eq',round(away_wge,3),'att mean',ATT_MEAN)
d0=out
d0.update({'coef2':coef,'se2':cse,'logit2':[float(x) for x in w],'base_ls':base_ls,'seasons':seasons,'n_model2':int(n),'logit_away':[float(x) for x in wa],'away_win_given_eq':away_wge,'att_mean':ATT_MEAN,
           'profiles':{k:dict(v,b=coef.get('hl_'+k,0.0),se=cse.get('hl_'+k,0.0)) for k,v in d0['profiles'].items()}})
open(os.path.join(ROOT,'docs','data','site_data.js'),'w').write('window.SITE_DATA = '+json.dumps(d0,ensure_ascii=False)+';\n')
print('saved KB', round(len(json.dumps(d0))/1024,1))
