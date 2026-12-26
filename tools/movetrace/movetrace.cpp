// Enveloppe de mesure : charge le ns.so d'origine, non modifié, et lui fait jouer des mouvements fixes.
// Même fichier pour le serveur officiel de Valve et pour Xash3D. Écrit movetrace.csv dans le dossier courant.
#include <dlfcn.h>
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "xash3d_types.h"
#include "const.h"
#include "progdefs.h"
#include "edict.h"
#include "eiface.h"

static enginefuncs_t eng, hooked;
static globalvars_t *globals;
static DLL_FUNCTIONS game;
static void *ns;
static const char *fakeCmd;

static const char *Cmd_Args_() { return fakeCmd ? "" : eng.pfnCmd_Args(); }
static const char *Cmd_Argv_( int i ) { return fakeCmd ? ( i ? "" : fakeCmd ) : eng.pfnCmd_Argv( i ); }
static int Cmd_Argc_() { return fakeCmd ? 1 : eng.pfnCmd_Argc(); }

static void Command( edict_t *e, const char *c ) { fakeCmd = c; game.pfnClientCommand( e ); fakeCmd = 0; }

static edict_t *Join( const char *name )
{
	edict_t *e = eng.pfnCreateFakeClient( name );
	if( !e ) { printf( "NSR-MOVE: pas de faux joueur\n" ); exit( 3 ); }
	char reject[128] = "";
	if( e->pvPrivateData ) eng.pfnFreeEntPrivateData( e );
	e->pvPrivateData = 0;
	e->v.frags = 0;
	((void (*)( entvars_t * ))dlsym( ns, "player" ))( &e->v );
	game.pfnClientConnect( e, name, "127.0.0.1", reject );
	game.pfnClientPutInServer( e );
	e->v.flags |= FL_FAKECLIENT;
	return e;
}

struct Input { float yaw, pitch, fwd, side; int buttons; };
typedef Input (*Script)( int t );
static Input Run( int t ) { Input i = { t * 1.1f, 0, 400, t % 200 < 100 ? 0.f : 400.f, IN_FORWARD }; return i; }
static Input Jump( int t ) { Input i = { 90 + t * .8f, 0, 400, 0, IN_FORWARD | ( t % 90 < 5 ? IN_JUMP : 0 ) }; return i; }
static Input Bhop( int t ) { bool l = ( t / 40 ) & 1; Input i = { t * .5f + ( l ? 1.f : -1.f ) * ( t % 40 ) * .9f, 0, t % 300 < 60 ? 400.f : 0.f, l ? -400.f : 400.f, ( l ? IN_MOVELEFT : IN_MOVERIGHT ) | ( t % 300 < 60 ? IN_FORWARD : t % 2 ? IN_JUMP : 0 ) }; return i; }
static Input Wall( int t ) { Input i = { 200, -60, 400, 0, IN_FORWARD | ( t > 700 ? IN_JUMP : 0 ) }; return i; }
static Input Duck( int t ) { Input i = { 270 + t * .7f, 0, 400, 0, IN_FORWARD | ( t % 150 < 80 ? IN_DUCK : 0 ) | ( t % 150 > 100 && t % 150 < 104 ? IN_JUMP : 0 ) }; return i; }

static void Play( FILE *f, const char *name, edict_t *e, const float *start, Script script )
{
	e->v.velocity[0] = e->v.velocity[1] = e->v.velocity[2] = 0;
	e->v.basevelocity[0] = e->v.basevelocity[1] = e->v.basevelocity[2] = 0;
	eng.pfnSetOrigin( e, start );
	for( int t = 0; t < 1000; t++ )
	{
		Input i = script( t );
		float a[3] = { i.pitch, i.yaw, 0 };
		eng.pfnRunPlayerMove( e, a, i.fwd, i.side, 0, i.buttons, 0, 10 );
		fprintf( f, "%s,%d,%.5f,%.5f,%.5f,%.5f,%.5f,%.5f,%d\n", name, t, e->v.origin[0], e->v.origin[1], e->v.origin[2], e->v.velocity[0], e->v.velocity[1], e->v.velocity[2], !!( e->v.flags & FL_ONGROUND ));
	}
}

static void StartFrame()
{
	static edict_t *marine, *skulk;
	static int phase;
	static float next = 3;
	game.pfnStartFrame();
	if( globals->time < next ) return;
	switch( phase++ )
	{
	case 0: marine = Join( "nsr_marine" ); skulk = Join( "nsr_skulk" ); next += 1; break;
	case 1: Command( marine, "jointeamone" ); Command( skulk, "jointeamtwo" ); next += 25; break;
	case 2:
	{
		float m[3] = { MARINE_POS }, s[3] = { SKULK_POS };
		printf( "NSR-MOVE: marine equipe %d vie %.0f a %.1f %.1f %.1f, skulk equipe %d vie %.0f classe %d a %.1f %.1f %.1f\n", marine->v.team, marine->v.health, marine->v.origin[0], marine->v.origin[1], marine->v.origin[2],
			skulk->v.team, skulk->v.health, skulk->v.iuser3, skulk->v.origin[0], skulk->v.origin[1], skulk->v.origin[2] );
		FILE *f = fopen( "movetrace.csv", "w" );
		fprintf( f, "scenario,tick,x,y,z,vx,vy,vz,onground\n" );
		Play( f, "marine_course", marine, m, Run ); Play( f, "marine_saut", marine, m, Jump );
		Play( f, "marine_bunnyhop", marine, m, Bhop ); Play( f, "marine_accroupi", marine, m, Duck );
		Play( f, "skulk_course", skulk, s, Run ); Play( f, "skulk_mur", skulk, s, Wall ); Play( f, "skulk_bond", skulk, s, Bhop );
		fclose( f );
		printf( "NSR-MOVE: fini\n" ); fflush( stdout );
		eng.pfnServerCommand( "quit\n" );
		next = 1e9;
	}
	}
}

extern "C" __attribute__((visibility("default"))) void GiveFnptrsToDll( enginefuncs_t *e, globalvars_t *g )
{
	eng = *e; hooked = *e; globals = g;
	hooked.pfnCmd_Args = Cmd_Args_; hooked.pfnCmd_Argv = Cmd_Argv_; hooked.pfnCmd_Argc = Cmd_Argc_;
	ns = dlopen( NS_SO, RTLD_NOW );
	if( !ns ) { printf( "NSR-MOVE: %s\n", dlerror() ); exit( 3 ); }
	((void (*)( enginefuncs_t *, globalvars_t * ))dlsym( ns, "GiveFnptrsToDll" ))( &hooked, g );
}
static int Api( const char *name, DLL_FUNCTIONS *t, int *v )
{
	int r = ((int (*)( DLL_FUNCTIONS *, int * ))dlsym( ns, name ))( &game, v );
	*t = game; t->pfnStartFrame = StartFrame;
	return r;
}
extern "C" __attribute__((visibility("default"))) int GetEntityAPI2( DLL_FUNCTIONS *t, int *v ) { return Api( "GetEntityAPI2", t, v ); }
extern "C" __attribute__((visibility("default"))) int GetEntityAPI( DLL_FUNCTIONS *t, int v )
{
	int r = ((int (*)( DLL_FUNCTIONS *, int ))dlsym( ns, "GetEntityAPI" ))( &game, v );
	*t = game; t->pfnStartFrame = StartFrame;
	return r;
}
