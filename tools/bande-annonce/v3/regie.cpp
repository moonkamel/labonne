// regie.cpp : metteur en scène de la bande-annonce. Enveloppe le ns.so d'origine ; les robots sont des acteurs dirigés
// par un fichier de scène (NSR_SCENE). Tir, dégâts, évolutions, animations : tout reste celui du jeu.
#include <dlfcn.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <string>
#include <vector>
#include "xash3d_types.h"
#include "const.h"
#include "progdefs.h"
#include "edict.h"
#include "eiface.h"
#include "entity_state.h"
static enginefuncs_t eng, hooked; static globalvars_t *gl; static DLL_FUNCTIONS game; static void *ns;
static std::vector<std::string> fake;
static const char *CmdArgs() { return fake.empty() ? eng.pfnCmd_Args() : fake.size() > 1 ? fake[1].c_str() : ""; }
static const char *CmdArgv( int i ) { return fake.empty() ? eng.pfnCmd_Argv( i ) : i < (int)fake.size() ? fake[i].c_str() : ""; }
static int CmdArgc() { return fake.empty() ? eng.pfnCmd_Argc() : fake.size(); }
static void Command( edict_t *e, const char *a, const char *b = 0 ) { fake.push_back( a ); if( b ) fake.push_back( b ); game.pfnClientCommand( e ); fake.clear(); }

struct pt { float t, x, y, z, v; };
struct hum // un joueur humain : regard, réflexes, doigts
{
	bool init = false; float vu = 0, but[2] = {}, dep[2] = {}, t0 = 0, dur = 0, bruit[2] = {}, prochain = 0, strafe = 1, tstrafe = 0, saut = 0, feu = 0, charge = 0, tcharge = 0, perdu = 0, tpist = 0, tprem = 0, bond = 0, hist[16][3] = {}; int nh = 0, der = 0; bool enc = false; unsigned g = 1; float marche = 0; float bloc = 0, tdeg = 0, cote = 1;
	float r() { g = g * 1103515245u + 12345u; return ((g >> 16) & 32767) / 32768.f; }
	float n() { return ( r() + r() + r() - 1.5f ) * 1.15f; }
};
struct acteur
{
	std::string nom, kit, role, arme; int equipe; float pos[3], yaw, pv, agi; std::vector<pt> route;
	int ent = 0, etape = 0, imp = 0, don = 0; bool place = false, mort = false, pret = false; float base[2] = {}, ang[2] = {}, vit[2] = {}, nimp = 0, next = 0, phase = 0, tir = 0, portee = 0; std::string enmain; std::string cible; hum h; int decl = -1; float tdecl = -1; float mur = 0, haut = 0;
};
static std::vector<acteur> A; static std::vector<std::pair<float, std::string>> V; static float T0 = 40; static bool lu;
static void Lire()
{
	if( lu ) return; lu = true; FILE *f = fopen( getenv( "NSR_SCENE" ), "r" ); char l[512], n[64], k[64], r[64], w[64]; float a, b, c, d, e, g; int q;
	while( f && fgets( l, sizeof l, f ))
	{
		if( sscanf( l, "T0 %f", &a ) == 1 ) T0 = a;
		else if( sscanf( l, "A %63s %d %63s %f %f %f %f %f %63s %63s %f", n, &q, k, &a, &b, &c, &d, &e, r, w, &g ) == 11 )
		{ acteur x; x.nom = n; x.equipe = q; x.kit = k; x.pos[0] = a; x.pos[1] = b; x.pos[2] = c; x.yaw = d; x.pv = e; x.role = r; x.arme = w; x.agi = g; x.phase = A.size() * 1.7f; A.push_back( x ); }
		else if( sscanf( l, "W %63s %f %f %f %f %f", n, &a, &b, &c, &d, &e ) == 6 ) { for( auto &x : A ) if( x.nom == n ) x.route.push_back( { a, b, c, d, e } ); }
		else if( sscanf( l, "C %63s %63s", n, k ) == 2 ) { for( auto &x : A ) if( x.nom == n ) x.cible = k; }
		else if( sscanf( l, "T %63s %f %f", n, &a, &b ) == 3 ) { for( auto &x : A ) if( x.nom == n ) { x.tir = a; x.portee = b; } }
		else if( sscanf( l, "D %63s %d %f", n, &q, &a ) == 3 ) { for( auto &x : A ) if( x.nom == n ) { x.decl = q; x.tdecl = a; } }
		else if( sscanf( l, "M %63s %f %f", n, &a, &b ) == 3 ) { for( auto &x : A ) if( x.nom == n ) { x.mur = a; x.haut = b; } }
		else if( sscanf( l, "V %f %63s", &a, n ) == 2 ) V.push_back( { a, n } );
	}
	if( f ) fclose( f );
}
static const std::vector<int> &Kit( const std::string &k )
{
	static std::vector<int> r; r.clear(); auto add = [&]( std::initializer_list<int> v ) { r.insert( r.end(), v ); };
	if( k == "hmg" ) add( { 64, 65, 23, 24, 25 } ); else if( k == "shotgun" ) add( { 64, 23, 24, 25 } ); else if( k == "gl" ) add( { 64, 66, 23, 24 } );
	else if( k == "heavy" ) add( { 64, 65, 20, 21, 38 } ); else if( k == "heavysg" ) add( { 64, 20, 21, 38, 23 } ); else if( k == "jet" ) add( { 64, 65, 20, 21, 39 } ); else if( k == "jetsg" ) add( { 64, 20, 21, 39, 23 } ); else if( k == "lmg" ) add( { 23, 24, 25 } );
	else if( k == "onos" ) add( { 117, 101, 118 } ); else if( k == "fade" ) add( { 116, 118, 107 } ); else if( k == "lerk" ) add( { 115, 118, 107 } ); else if( k == "gorge" ) add( { 114, 118 } ); else if( k == "skulk" ) add( { 107, 118, 126 } );
	return r;
}
static bool Pret( acteur &a, edict_t *e ) // la forme ou l'équipement voulu est-il là ?
{
	const char *m = e->v.model ? eng.pfnSzFromIndex( e->v.model ) : ""; int u = e->v.iuser3;
	if( a.kit == "onos" ) return u == 7 || strstr( m, "alien5" ); if( a.kit == "fade" ) return strstr( m, "alien4" ); if( a.kit == "lerk" ) return strstr( m, "alien3" ); if( a.kit == "gorge" ) return strstr( m, "alien2" );
	if( a.kit.compare( 0, 5, "heavy" ) == 0 ) return strstr( m, "heavy" ); if( a.kit.compare( 0, 3, "jet" ) == 0 ) return ( strstr( m, "jet" ) || e->v.iuser4 & 64 );
	return a.imp > 10;
}
static acteur *De( int ent ) { for( auto &a : A ) if( a.ent == ent ) return &a; return 0; }
static float Diff( float a ) { while( a > 180 ) a -= 360; while( a < -180 ) a += 360; return a; }
static bool Voit( edict_t *e, edict_t *o )
{
	float s[3] = { e->v.origin[0], e->v.origin[1], e->v.origin[2] + e->v.view_ofs[2] }, d[3] = { o->v.origin[0], o->v.origin[1], o->v.origin[2] + 8 }; TraceResult t;
	eng.pfnTraceLine( s, d, 1, e, &t ); return t.flFraction > .97f;
}
static edict_t *Cible( acteur &a, edict_t *e, float &dist )
{
	edict_t *b = 0; dist = 1e9; float note = 1e9;
	for( auto &o : A ) if( o.equipe != a.equipe && o.place && !o.mort )
	{
		edict_t *q = eng.pfnPEntityOfEntIndex( o.ent ); if( !q || q->v.health <= 0 || q->v.deadflag ) continue; if( !a.cible.empty() && a.cible != o.nom ) { bool viv = false; for( auto &z : A ) if( z.nom == a.cible && !z.mort ) viv = true; if( viv ) continue; }
		float d = sqrtf( powf( q->v.origin[0] - e->v.origin[0], 2 ) + powf( q->v.origin[1] - e->v.origin[1], 2 ) + powf( q->v.origin[2] - e->v.origin[2], 2 ));
		if( !Voit( e, q )) continue;
		float y = atan2f( q->v.origin[1] - e->v.origin[1], q->v.origin[0] - e->v.origin[0] ) * 57.29578f, n = d * ( 1 + fabsf( Diff( y - a.ang[1] )) / 90 ); if( n < note ) { note = n; b = q; dist = d; }
	}
	return b;
}
static void Arme( acteur &a, edict_t *e, const char *w ) { if( a.enmain != w ) { a.enmain = w; Command( e, w ); } }
static float Fin( float u ) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * u * ( 10 - 15 * u + 6 * u * u ); } // geste de souris : départ franc, arrivée douce
static void Geste( acteur &a, float t, float p, float y, float dur ) { hum &h = a.h; h.dep[0] = a.ang[0]; h.dep[1] = a.ang[1]; h.but[0] = p; h.but[1] = a.ang[1] + Diff( y - a.ang[1] ); h.t0 = t; h.dur = dur; }
// J = marine joueur ; Jp = marine moyen (proie) ; Jk = skulk ennemi ; Js = skulk joueur ; Jf = fade joueur
static void Humain( acteur &a, edict_t *e, float t, byte ms )
{
	hum &h = a.h; float dt = ms / 1000.f; bool alien = a.equipe == 2, heros = a.nom == "H", proie = a.role == "Jp"; unsigned short b = 0; float *o = e->v.origin;
	if( !h.init ) { h.init = true; h.g = 7919u * ( a.ent + 3 ) + (unsigned)( a.pos[0] * 3 ); h.but[1] = a.ang[1]; h.tstrafe = t + .5f; h.saut = t + 1 + h.r() * 1.5f; h.strafe = h.r() < .5f ? -1 : 1; }
	// bruit de main, lent et faible
	for( int k = 0; k < 2; k++ ) h.bruit[k] += -h.bruit[k] * dt / .22f + h.n() * sqrtf( dt ) * ( proie ? 5.5f : 2.6f );
	// --- parcours
	float dir[2] = { 0, 0 }, loin[3] = { 0, 0, 0 }; bool route = false; int nr = a.route.size();
	while( a.etape < nr ) { pt &q = a.route[a.etape]; if( t - T0 < q.t ) break; if( hypotf( q.x - o[0], q.y - o[1] ) < ( a.kit == "fade" ? 120 : alien ? 90 : 62 )) { a.etape++; continue; } route = true; break; }
	if( route )
	{
		pt &q = a.route[a.etape], &l = a.route[a.etape + 3 < nr ? a.etape + 3 : nr - 1]; float x = q.x - o[0], y = q.y - o[1], n = hypotf( x, y ); dir[0] = x / n; dir[1] = y / n; loin[0] = l.x; loin[1] = l.y; loin[2] = l.z;
	}
	// --- cible : vue, puis temps de réaction
	float d; edict_t *c = Cible( a, e, d ); int ic = c ? eng.pfnIndexOfEdict( c ) : 0; float X = 0, Y = 0, Z = 0, py = 0, pp = 0;
	if( c )
	{
		acteur *q = De( ic ); bool pres = d < ( alien ? 1500 : a.portee > 0 ? a.portee * 1.5f : 1250 ) && t - T0 > a.tir; float ec = fabsf( Diff( atan2f( c->v.origin[1] - o[1], c->v.origin[0] - o[0] ) * 57.29578f - a.ang[1] ));
		if( !pres || ( ec > ( proie ? 65 : 80 ) && d > ( proie ? 130 : 230 )) || !q ) { c = 0; ic = 0; }
	}
	if( ic != h.der ) { if( ic ) h.vu = t; else h.perdu = t; h.der = ic; h.nh = 0; h.enc = false; }
	float react = alien ? .1f : proie ? .34f : .17f; bool combat = c && t - h.vu > react;
	if( c )
	{
		float tete = alien ? 14 : strstr( eng.pfnSzFromIndex( c->v.model ), "alien1" ) ? 0 : 12, av = .035f;
		X = c->v.origin[0] + ( c->v.velocity[0] - e->v.velocity[0] * .4f ) * av - o[0]; Y = c->v.origin[1] + ( c->v.velocity[1] - e->v.velocity[1] * .4f ) * av - o[1]; Z = c->v.origin[2] + tete - o[2] - e->v.view_ofs[2];
		py = atan2f( Y, X ) * 57.29578f; pp = -atan2f( Z, hypotf( X, Y )) * 57.29578f;
	}
	// --- regard
	float regy = h.but[1], regp = h.but[0]; bool suit = false;
	if( combat && !h.enc ) { h.enc = true; float er = hypotf( Diff( py - a.ang[1] ), pp - a.ang[0] ); Geste( a, t, pp + h.n() * er * .07f, py + h.n() * er * .09f, .075f + er / 620.f ); }
	else if( combat && t > h.t0 + h.dur ) suit = true;
	else if( !combat && t > h.t0 + h.dur && t > h.prochain )
	{
		float vy = a.ang[1], vp = 0; bool veut = false;
		if( route ) { vy = atan2f( loin[1] - o[1], loin[0] - o[0] ) * 57.29578f; vp = -atan2f( loin[2] + ( alien ? 0 : 6 ) - o[2] - ( alien ? 0 : 10 ), hypotf( loin[0] - o[0], loin[1] - o[1] ) + 120 ) * 57.29578f; veut = true; if( alien ) vp -= a.haut > 0 ? 8 : 0; }
		else if( a.role == "Jp" || heros ) { vy = a.ang[1] + h.n() * 34; veut = true; }
		float er = hypotf( Diff( vy - a.ang[1] ), ( vp - a.ang[0] ) * .8f );
		if( veut && ( er > ( alien ? 5 : 8 ) || !route ) && t - h.perdu > ( heros ? .22f : .4f )) { Geste( a, t, vp + h.n() * 1.5f, vy + h.n() * 3, .13f + er / 330.f ); h.prochain = h.t0 + h.dur + ( route ? .06f + h.r() * .22f : .5f + h.r() * .8f ); }
	}
	if( suit )
	{
		float w = alien ? 17 : proie ? 11 : 21, vy = py + h.bruit[1] * ( d < 200 ? 1.8f : 1 ), vp = pp + h.bruit[0] * .7f; // poursuite à la souris
		for( int k = 0; k < 2; k++ ) { float er = k ? Diff( vy - a.ang[1] ) : vp - a.ang[0]; for( int z = 0; z < 4; z++ ) { float q = dt / 4; a.vit[k] += ( w * w * er - 1.8f * w * a.vit[k] ) * q; float m = a.vit[k]; if( m > 900 ) m = 900; if( m < -900 ) m = -900; a.vit[k] = m; a.ang[k] += m * q; er -= m * q; } }
		h.but[0] = a.ang[0]; h.but[1] = a.ang[1];
	}
	else { float u = h.dur > 0 ? Fin(( t - h.t0 ) / h.dur ) : 1; for( int k = 0; k < 2; k++ ) { float v = h.dep[k] + ( h.but[k] - h.dep[k] ) * u; if( h.dur <= 0 || t > h.t0 + h.dur + .3f ) v = h.but[k]; a.vit[k] = dt > 0 ? ( v - a.ang[k] ) / dt : 0; a.ang[k] = v; } }
	if( a.ang[0] > 80 ) a.ang[0] = 80; if( a.ang[0] < -80 ) a.ang[0] = -80;
	float er = c ? hypotf( Diff( py - a.ang[1] ), pp - a.ang[0] ) : 99, vit = 1; bool bouge = route;
	bool sol = e->v.flags & FL_ONGROUND;
	if( !alien )
	{
		float rx = cosf( a.ang[1] / 57.29578f ), ry = sinf( a.ang[1] / 57.29578f );
		if( t > h.tstrafe ) { h.strafe = -h.strafe; h.tstrafe = t + ( c ? .28f + h.r() * .5f : .7f + h.r() * .9f ); }
		if( c && !proie )
		{
			float av = d < 190 ? -1 : d < 380 ? -.15f : route ? .7f : .1f, x = rx * av + ry * h.strafe, y = ry * av - rx * h.strafe, k = hypotf( x, y ); dir[0] = x / k; dir[1] = y / k; bouge = true;
			if( d < 150 && sol && t > h.saut ) { b |= 2; h.saut = t + .55f + h.r() * .5f; }
		}
		else if( c ) { if( combat ) { float av = d < 200 ? -.8f : 0, x = rx * av + ry * h.strafe * .8f, y = ry * av - rx * h.strafe * .8f; dir[0] = x; dir[1] = y; bouge = true; } }
		else if( route )
		{
			float x = dir[0] + -dir[1] * h.strafe * .16f, y = dir[1] + dir[0] * h.strafe * .16f, k = hypotf( x, y ); dir[0] = x / k; dir[1] = y / k;
			if( heros && sol && t > h.saut && hypotf( e->v.velocity[0], e->v.velocity[1] ) > 150 ) { b |= 2; h.saut = t + ( h.r() < .45f ? .62f : 1.8f + h.r() * 1.6f ); }
			if( proie ) vit = .8f;
		}
		// tir, chargeur, pistolet
		bool sg = a.arme == "weapon_shotgun", hmg = a.arme == "weapon_heavymachinegun"; float plein = sg ? 4.4f : hmg ? 7.5f : 4.4f;
		if( h.tcharge > 0 ) { if( t < h.tcharge - ( sg ? 1.6f : 2.2f )) b |= 8192; if( t > h.tcharge ) { h.tcharge = 0; h.charge = 0; } else if( sg && combat && er < 8 ) h.tcharge = 0; }
		if( h.tcharge <= 0 )
		{
			bool vise = combat && t > h.t0 + h.dur * .8f && er < ( d < 160 ? 11 : 5 ) && d < ( a.portee > 0 ? a.portee : sg ? 420 : 1300 ); if( vise ) h.feu = t + .09f + h.r() * .05f;
			bool tire = t < h.feu;
			if( h.charge > plein && h.tpist <= 0 && !proie ) { if( c && d < 700 ) { h.tpist = t; Arme( a, e, "weapon_pistol" ); } else if( !c ) { h.tcharge = t + 2.6f; tire = false; } }
			if( h.tpist > 0 ) { if( tire && t - h.tpist > .45f && fmodf( t - h.tpist, .17f ) < .07f ) b |= 1; if( !c && t - h.perdu > .5f ) { h.tpist = 0; Arme( a, e, a.arme.c_str()); h.tcharge = t + 3.0f; } }
			else if( tire ) { b |= 1; h.charge += dt; }
			else if( !c && t - h.perdu > .45f && h.charge > ( sg ? 1.2f : .9f ) && !proie ) h.tcharge = t + ( sg ? 2.4f : 2.7f );
		}
	}
	else
	{
		bool skulk = a.kit == "skulk"; float hy = hypotf( X, Y );
		if( c && d < 1100 ) { dir[0] = X / hy; dir[1] = Y / hy; bouge = true; }
		if( skulk )
		{
			float zz = !c || d > 260 ? 1 : 0;
			if( t > h.tstrafe ) { h.strafe = -h.strafe; h.tstrafe = t + .3f + h.r() * .5f; }
			// il longe un mur, monte, puis saute
			if( a.mur != 0 && ( !c || d > 330 ) && bouge ) { float x = dir[0] + dir[1] * a.mur, y = dir[1] - dir[0] * a.mur, k = hypotf( x, y ); dir[0] = x / k; dir[1] = y / k; }
			else if( zz && bouge ) { float x = dir[0] + dir[1] * h.strafe * .55f, y = dir[1] - dir[0] * h.strafe * .55f, k = hypotf( x, y ); dir[0] = x / k; dir[1] = y / k; }
			if( heros ? d > 170 && d < 480 && combat && er < 9 && t > h.bond : d > 150 && d < 430 && combat && er < 16 && t > h.bond ) { Arme( a, e, "weapon_leap" ); if( !h.tprem ) h.tprem = t; if( t - h.tprem > .12f ) b |= 1; if( t - h.tprem > .3f ) { h.bond = t + .75f + h.r() * .5f; h.tprem = 0; } }
			else { if( t > h.bond - .55f || d < 130 ) { Arme( a, e, "weapon_bitegun" ); h.tprem = 0; } if( c && d < 96 ) b |= 1; }
			if( sol && bouge && t > h.saut && ( !c || d > 140 )) { b |= 2; h.saut = t + ( heros ? .5f : .45f ) + h.r() * .9f; }
		}
		else if( a.kit == "fade" )
		{
			bool bl = ( c && combat && d > 260 && er < 16 ) || ( !c && route && t > h.saut );
			if( bl ) { Arme( a, e, "weapon_blink" ); if( fmodf( t + a.phase, .42f ) < .26f ) b |= 1; if( !c && t > h.saut + .5f ) h.saut = t + 1.3f + h.r(); }
			else { Arme( a, e, "weapon_swipe" ); if( c && d < 125 ) b |= 1; }
		}
	}
	// coincé contre un coin : il contourne en sautant
	bool pousse = bouge && !( c && d < 120 ); if( pousse && hypotf( e->v.velocity[0], e->v.velocity[1] ) < 45 ) h.bloc += dt; else h.bloc = 0;
	if( h.bloc > .16f && t > h.tdeg ) { h.cote = -h.cote; h.tdeg = t + .38f; h.bloc = 0; if( route && !c && a.etape + 1 < nr && h.r() < .4f ) a.etape++; }
	if( t < h.tdeg ) { float x = dir[0] * .25f - dir[1] * h.cote, y = dir[1] * .25f + dir[0] * h.cote, k = hypotf( x, y ) + .001f; dir[0] = x / k; dir[1] = y / k; if( sol && h.tdeg - t < .2f ) b |= 2; }
	float f = 0, s = 0;
	if( bouge ) { float y = a.ang[1] / 57.29578f, cy = cosf( y ), sy = sinf( y ); f = ( dir[0] * cy + dir[1] * sy ) * 450 * vit; s = ( dir[0] * sy - dir[1] * cy ) * 450 * vit; if( f > 60 ) b |= IN_FORWARD; if( f < -60 ) b |= IN_BACK; if( s > 60 ) b |= IN_MOVERIGHT; if( s < -60 ) b |= IN_MOVELEFT; }
	float an[3] = { a.ang[0], a.ang[1], 0 };
	if( a.role == "Jk" && a.haut > 0 && ( !c || d > 330 ) && bouge ) an[0] = -28 * ( o[2] < a.pos[2] + a.haut ? 1 : -.3f ); // grimpe
	e->v.v_angle[0] = an[0]; e->v.v_angle[1] = an[1]; if( a.pv > 5000 ) e->v.health = 100;
	eng.pfnRunPlayerMove( e, an, f, s, 0, b, 0, ms );
}
static void Move( edict_t *e, const float *va, float f, float s, float u, unsigned short b, byte imp, byte ms )
{
	int i = eng.pfnIndexOfEdict( e ); acteur *p = De( i ); float t = gl->time, n0[3] = { 0, e->v.v_angle[1], 0 };
	if( !p ) { eng.pfnRunPlayerMove( e, n0, 0, 0, 0, 0, 0, ms ); return; }
	acteur &a = *p;
	if( e->v.health <= 0 || e->v.deadflag ) { if( a.place && !a.mort ) { a.mort = true; } eng.pfnRunPlayerMove( e, n0, 0, 0, 0, a.place ? 0 : 1, 0, ms ); return; }
	if( a.mort ) { eng.pfnRunPlayerMove( e, n0, 0, 0, 0, 0, 0, ms ); return; }
	if( t > T0 - 5 && t < T0 && a.equipe == 1 && a.don < 4 && t > T0 - 5 + a.don ) // le matériel voulu, donné par la triche d'origine du jeu
	{
		int k = a.don++; const char *o = 0;
		if( k == 0 ) o = a.kit.compare( 0, 5, "heavy" ) == 0 ? "item_heavyarmor" : a.kit.compare( 0, 3, "jet" ) == 0 ? "item_jetpack" : 0;
		else if( k < 3 && a.arme != "-" ) o = a.arme.c_str();
		if( o ) Command( e, "give", o ); if( k == 3 && a.arme != "-" ) Command( e, a.arme.c_str());
	}
	if( t < T0 ) // loge des acteurs : niveaux, évolutions, équipement
	{
		imp = 0;
		if( t > 12 && t > a.nimp && !( a.imp > 3 && Pret( a, e ) && a.imp > 24 )) { a.nimp = t + .45f; int k = a.imp++; if( k < 22 ) Command( e, "givexp", "10" ); auto &q = Kit( a.kit ); if( k > 2 && !q.empty() ) imp = q[k % q.size()]; }
		eng.pfnRunPlayerMove( e, n0, 0, 0, 0, 0, imp, ms ); return;
	}
	if( !a.place && a.decl >= 0 ) { acteur *z = 0; for( auto &o : A ) if( o.nom == "H" ) z = &o; bool go = z && z->place && ( z->etape >= a.decl ) && t - T0 >= a.tdecl; if( !go ) { eng.pfnRunPlayerMove( e, n0, 0, 0, 0, 0, 0, ms ); return; } }
	if( !a.place )
	{
		a.place = true; a.pret = Pret( a, e ); printf( "ACTEUR %s ent %d kit %s %s modele %s arme %s\n", a.nom.c_str(), i, a.kit.c_str(), a.pret ? "ok" : "PAS PRET", eng.pfnSzFromIndex( e->v.model ), e->v.weaponmodel ? eng.pfnSzFromIndex( e->v.weaponmodel ) : "-" ); fflush( stdout );
		eng.pfnSetOrigin( e, a.pos ); e->v.velocity[0] = e->v.velocity[1] = e->v.velocity[2] = 0; a.ang[0] = 0; a.ang[1] = a.yaw; a.base[0] = a.pos[0]; a.base[1] = a.pos[1]; e->v.health = a.pv; if( a.pv < 100 ) e->v.armorvalue = 0;
		if( a.arme != "-" ) Arme( a, e, a.arme.c_str());
	}
	if( a.role[0] == 'J' ) { Humain( a, e, t, ms ); return; }
	float dt = ms / 1000.f, d; edict_t *c = Cible( a, e, d ); const std::string &m = a.enmain; bool alien = a.equipe == 2;
	float veut[2] = { 0, a.ang[1] }, dir[2] = { 0, 0 }, vit = 1; b = 0; u = 0; bool route = false;
	while( a.etape < (int)a.route.size() && t - T0 >= a.route[a.etape].t )
	{
		pt &q = a.route[a.etape]; float x = q.x - e->v.origin[0], y = q.y - e->v.origin[1], h = hypotf( x, y );
		a.base[0] = q.x; a.base[1] = q.y; if( h < 28 ) { a.etape++; continue; }
		dir[0] = x / h; dir[1] = y / h; vit = q.v; route = true; veut[1] = atan2f( y, x ) * 57.29578f; break;
	}
	bool combat = c && a.role != "marche" && a.role != "pose" && t - T0 > a.tir && ( alien || a.portee <= 0 || d < a.portee );
	if( combat )
	{
		float h = 6; if( !alien && strstr( eng.pfnSzFromIndex( c->v.model ), "alien1" )) h = -4;
		float av = alien ? .02f : .05f, x = c->v.origin[0] + c->v.velocity[0] * av - e->v.origin[0], y = c->v.origin[1] + c->v.velocity[1] * av - e->v.origin[1], z = c->v.origin[2] + h - e->v.origin[2] - e->v.view_ofs[2], g = hypotf( x, y );
		if( alien ) z = c->v.origin[2] + 10 - e->v.origin[2] - e->v.view_ofs[2];
		veut[1] = atan2f( y, x ) * 57.29578f + sinf( t * 2.3f + a.phase ) * 1.2f; veut[0] = -atan2f( z, g ) * 57.29578f + sinf( t * 3.1f + a.phase ) * .7f;
		if( alien && a.role != "fixe" )
		{
			if( !route || d < 400 ) { dir[0] = x / g; dir[1] = y / g; vit = 1; route = true; }
			if( a.kit == "skulk" && d > 170 ) { float w = sinf( t * 4 + a.phase ) * .55f, X = dir[0] - dir[1] * w, Y = dir[1] + dir[0] * w, n = hypotf( X, Y ); dir[0] = X / n; dir[1] = Y / n; }
		}
		else if( !route && a.role != "fixe" )
		{
			// il danse autour de son poste sans jamais couper la ligne de tir des autres
			float amp = a.pv > 5000 ? 95 : 34, w = sinf( t * 1.7f + a.phase ) * amp, r = a.pv > 5000 ? ( d < 260 ? -60 : 40 * sinf( t * .9f )) : 0, hy = a.yaw / 57.29578f, cx = cosf( hy ), cy = sinf( hy );
			float X = a.base[0] + cx * r - cy * w - e->v.origin[0], Y = a.base[1] + cy * r + cx * w - e->v.origin[1], n = hypotf( X, Y );
			if( n > 9 ) { dir[0] = X / n; dir[1] = Y / n; route = true; vit = fminf( 1, n / 40 ); }
		}
	}
	else if( route && a.role == "guet" ) veut[1] += sinf( t * 1.3f + a.phase ) * 24; // il fouille du regard en marchant
	else if( !route && a.role == "guet" ) veut[1] = a.yaw + sinf( t * 1.1f + a.phase ) * 20;
	// visée : ressort amorti, comme une main sur la souris
	float w = ( a.agi > 0 ? a.agi : 1 ) * ( combat ? 15 : 7 );
	for( int k = 0; k < 2; k++ ) { float er = k ? Diff( veut[1] - a.ang[1] ) : veut[0] - a.ang[0]; int n = 4; for( int z = 0; z < n; z++ ) { float h = dt / n; a.vit[k] += ( w * w * er - 2 * .85f * w * a.vit[k] ) * h; a.ang[k] += a.vit[k] * h; er -= a.vit[k] * h; } }
	a.ang[1] = Diff( a.ang[1] ); float er = hypotf( Diff( veut[1] - a.ang[1] ), veut[0] - a.ang[0] );
	if( combat )
	{
		if( !alien ) { float por = m == "weapon_shotgun" ? 480 : 1500; if( er < 9 && d < por && !( m != "weapon_shotgun" && fmodf( t + a.phase, 1.5f ) > 1.25f && d > 350 )) b |= 1; }
		else if( a.kit == "fade" ) { if( a.role != "sansblink" && d > 330 ) { Arme( a, e, "weapon_blink" ); if( er < 12 && fmodf( t + a.phase, .5f ) < .3f ) b |= 1; } else { Arme( a, e, "weapon_swipe" ); if( d < 135 ) b |= 1; } }
		else if( a.kit == "skulk" ) { if( d > 200 && d < 520 && er < 14 ) { Arme( a, e, "weapon_leap" ); b |= 1; } else { Arme( a, e, "weapon_bitegun" ); if( d < 105 ) b |= 1; } if( fmodf( t + a.phase, .7f ) < .06f && d > 150 ) b |= 2; }
		else if( a.kit == "onos" ) { if( a.role == "charge" && d > 170 ) { Arme( a, e, "weapon_charge" ); b |= 1; } else { Arme( a, e, "weapon_claws" ); if( d < 175 ) b |= 1; } }
		else if( a.kit == "lerk" ) { Arme( a, e, a.arme == "-" ? "weapon_bite2gun" : a.arme.c_str()); if( d < ( m == "weapon_bite2gun" ? 115 : 900 ) && er < 12 ) b |= 1; if( fmodf( t + a.phase, .32f ) < .09f && e->v.origin[2] < c->v.origin[2] + 70 ) b |= 2; else b |= 2 * ( fmodf( t + a.phase, .32f ) < .27f && e->v.velocity[2] < 0 ); }
		else if( a.kit == "gorge" ) { if( er < 6 ) b |= 1; }
	}
	else if( a.kit == "lerk" && route ) { b |= 2 * ( fmodf( t + a.phase, .32f ) < .1f || e->v.velocity[2] < -40 ); }
	if( a.role == "tire" ) b |= 1;
	if( a.kit.compare( 0, 3, "jet" ) == 0 && ( combat || route ) && fmodf( t + a.phase, 1.6f ) < 1.0f ) b |= 2;
	if( route ) { float y = a.ang[1] / 57.29578f, cy = cosf( y ), sy = sinf( y ); f = ( dir[0] * cy + dir[1] * sy ) * 450 * vit; s = ( dir[0] * sy - dir[1] * cy ) * 450 * vit; if( f > 60 ) b |= IN_FORWARD; if( f < -60 ) b |= IN_BACK; if( s > 60 ) b |= IN_MOVERIGHT; if( s < -60 ) b |= IN_MOVELEFT; } else f = s = 0;
	float an[3] = { a.ang[0], a.ang[1], 0 }; e->v.v_angle[0] = an[0]; e->v.v_angle[1] = an[1];
	if( a.pv > 5000 ) e->v.health = 100;
	eng.pfnRunPlayerMove( e, an, f, s, u, b, 0, ms );
}
static void StartFrame()
{
	game.pfnStartFrame(); Lire(); float t = gl->time;
	for( int i = 1; i <= gl->maxClients; i++ )
	{
		edict_t *e = eng.pfnPEntityOfEntIndex( i ); if( !e || e->free || !e->pvPrivateData ) continue;
		if( e->v.flags & FL_FAKECLIENT ) // distribution des rôles, par équipe
		{
			if( t > 10 && !De( i ) && e->v.health > 0 && ( e->v.team == 1 || e->v.team == 2 )) for( auto &a : A ) if( !a.ent && a.equipe == e->v.team ) { a.ent = i; break; }
			if( t < T0 || ( De( i ) && De( i )->pv > 5000 )) e->v.takedamage = 0; else if( De( i )) { acteur *a = De( i ); if( a->place && !a->mort && ( t - T0 < a->tir - .1f && a->equipe == 2 )) e->v.takedamage = 0; else if( a->place && !a->mort && e->v.takedamage == 0 ) e->v.takedamage = 2; }
		}
		else if( t > T0 - 6 && !V.empty() && e->v.iuser1 ) // le spectateur suit le regard voulu
		{
			std::string n = V[0].second; for( auto &v : V ) if( t >= T0 + v.first - .05f ) n = v.second;
			for( auto &a : A ) if( a.nom == n && a.ent && ( e->v.iuser2 != a.ent || e->v.iuser1 != 4 )) { static float nx; if( t > nx ) { nx = t + .05f; Command( e, "specmode", "4" ); Command( e, "follow", std::to_string( a.ent ).c_str()); } }
		}
	}
	static FILE *f; static float next; if( !f && getenv( "NSR_JOURNAL" )) f = fopen( getenv( "NSR_JOURNAL" ), "w" );
	if( !f || t < next ) return; next = t + .05f;
	if( t > T0 - 2 ) { for( auto &a : A ) if( a.ent ) { edict_t *e = eng.pfnPEntityOfEntIndex( a.ent ); fprintf( f, "%.2f %s %d %.0f %.1f %.1f %.1f %.1f %.1f %d %s %d\n", t, a.nom.c_str(), a.equipe, e->v.health, e->v.origin[0], e->v.origin[1], e->v.origin[2], e->v.v_angle[0], e->v.v_angle[1], e->v.button, e->v.model ? eng.pfnSzFromIndex( e->v.model ) : "-", a.mort ); }
	for( int i = 1; i <= gl->maxClients; i++ ) { edict_t *e = eng.pfnPEntityOfEntIndex( i ); if( e && !e->free && e->pvPrivateData && !( e->v.flags & FL_FAKECLIENT )) fprintf( f, "%.2f SPEC 0 0 0 0 0 %d %d 0 - 0\n", t, e->v.iuser1, e->v.iuser2 ); } fflush( f ); }
}
#define EXP extern "C" __attribute__((visibility("default")))
EXP void GiveFnptrsToDll( enginefuncs_t *e, globalvars_t *g )
{
	eng = *e; hooked = *e; gl = g; hooked.pfnCmd_Args = CmdArgs; hooked.pfnCmd_Argv = CmdArgv; hooked.pfnCmd_Argc = CmdArgc; hooked.pfnRunPlayerMove = Move;
	ns = dlopen( NS_SO, RTLD_NOW ); if( !ns ) { printf( "REGIE: %s\n", dlerror() ); exit( 3 ); }
	((void (*)( enginefuncs_t *, globalvars_t * ))dlsym( ns, "GiveFnptrsToDll" ))( &hooked, g );
}
EXP int GetEntityAPI2( DLL_FUNCTIONS *t, int *v ) { int r = ((int (*)( DLL_FUNCTIONS *, int * ))dlsym( ns, "GetEntityAPI2" ))( &game, v ); *t = game; t->pfnStartFrame = StartFrame; return r; }
EXP int GetEntityAPI( DLL_FUNCTIONS *t, int v ) { int r = ((int (*)( DLL_FUNCTIONS *, int ))dlsym( ns, "GetEntityAPI" ))( &game, v ); *t = game; t->pfnStartFrame = StartFrame; return r; }
