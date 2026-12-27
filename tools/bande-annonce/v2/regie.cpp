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
struct acteur
{
	std::string nom, kit, role, arme; int equipe; float pos[3], yaw, pv, agi; std::vector<pt> route;
	int ent = 0, etape = 0, imp = 0, don = 0; bool place = false, mort = false, pret = false; float base[2] = {}, ang[2] = {}, vit[2] = {}, nimp = 0, next = 0, phase = 0, tir = 0, portee = 0; std::string enmain; std::string cible;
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
	if( !a.place )
	{
		a.place = true; a.pret = Pret( a, e ); printf( "ACTEUR %s ent %d kit %s %s modele %s arme %s\n", a.nom.c_str(), i, a.kit.c_str(), a.pret ? "ok" : "PAS PRET", eng.pfnSzFromIndex( e->v.model ), e->v.weaponmodel ? eng.pfnSzFromIndex( e->v.weaponmodel ) : "-" ); fflush( stdout );
		eng.pfnSetOrigin( e, a.pos ); e->v.velocity[0] = e->v.velocity[1] = e->v.velocity[2] = 0; a.ang[0] = 0; a.ang[1] = a.yaw; a.base[0] = a.pos[0]; a.base[1] = a.pos[1]; e->v.health = a.pv; if( a.pv < 100 ) e->v.armorvalue = 0;
		if( a.arme != "-" ) Arme( a, e, a.arme.c_str());
	}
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
