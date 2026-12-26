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
#include "entity_state.h"

static enginefuncs_t eng, hooked;
static globalvars_t *globals;
static DLL_FUNCTIONS game;
static void *ns;
static const char *fakeCmd;

static const char *Cmd_Args_() { return fakeCmd ? "" : eng.pfnCmd_Args(); }
static const char *Cmd_Argv_( int i ) { return fakeCmd ? ( i ? "" : fakeCmd ) : eng.pfnCmd_Argv( i ); }
static int Cmd_Argc_() { return fakeCmd ? 1 : eng.pfnCmd_Argc(); }

static void Command( edict_t *e, const char *c ) { fakeCmd = c; game.pfnClientCommand( e ); fakeCmd = 0; }


// film : chaque robot demande ses améliorations avec les vrais ordres du jeu (forme de vie, armure lourde, armes)
static void Move( edict_t *e, const float *a, float f, float si, float u, unsigned short b, byte imp, byte ms )
{
	static float next[64]; static int pas[64]; int i = eng.pfnIndexOfEdict( e );
	static const int marine[4][6] = { { 20, 21, 38, 23, 64, 65 }, { 23, 64, 65, 66, 20, 21 }, { 20, 21, 39, 23, 64, 65 }, { 23, 64, 20, 21, 65, 22 } }, alien[6] = { 117, 116, 115, 116, 113, 117 };
	if( getenv( "NSR_XP" ) && atoi( getenv( "NSR_XP" )) && i < 64 && globals->time > 20 && globals->time > next[i] && e->v.health > 0 )
	{
		next[i] = globals->time + 1.3f; int p = pas[i]++, k = i / 2;
		if( p < 9 ) Command( e, "givexp" );
		if( p > 2 ) imp = e->v.team == 1 ? marine[k & 3][p % 6] : ( p & 1 ) && k % 6 != 4 ? alien[k % 6] : ( p & 2 ? 101 : 107 );
	}
	eng.pfnRunPlayerMove( e, a, f, si, u, b, imp, ms );
}

// film : journal des joueurs (10 fois par seconde), expérience donnée aux robots, spectateur invisible
static void StartFrame()
{
	game.pfnStartFrame();
	static FILE *f; static float next; if( !f ) f = fopen( getenv( "NSR_JOURNAL" ), "w" );
	if( globals->time < next ) return; next = globals->time + .1f;
	for( int i = 1; i <= globals->maxClients; i++ )
	{
		edict_t *e = eng.pfnPEntityOfEntIndex( i ); if( !e || e->free || !e->pvPrivateData ) continue;
		fprintf( f, "%.2f %d %d %d %d %.0f %.0f %.0f %.0f %.0f %.0f %.0f %d %d %d %s\n", globals->time, i, e->v.team, e->v.iuser3, ( e->v.flags & FL_FAKECLIENT ) != 0, e->v.health, e->v.origin[0], e->v.origin[1], e->v.origin[2], e->v.v_angle[0], e->v.v_angle[1], e->v.view_ofs[2], e->v.button, e->v.effects, e->v.iuser1, e->v.model ? eng.pfnSzFromIndex( e->v.model ) : "-" );
	}
	fflush( f );
}
extern "C" __attribute__((visibility("default"))) void GiveFnptrsToDll( enginefuncs_t *e, globalvars_t *g )
{
	eng = *e; hooked = *e; globals = g;
	hooked.pfnCmd_Args = Cmd_Args_; hooked.pfnCmd_Argv = Cmd_Argv_; hooked.pfnCmd_Argc = Cmd_Argc_;
	hooked.pfnRunPlayerMove = Move;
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
