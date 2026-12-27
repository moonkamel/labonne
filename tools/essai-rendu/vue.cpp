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

static float vx, vy, vz, vyaw; static bool pose;
static void StartFrame()
{
	game.pfnStartFrame();
	int k = 0;
	for( int i = 1; pose && i <= globals->maxClients; i++ )
	{
		edict_t *e = eng.pfnPEntityOfEntIndex( i );
		if( !e || e->free || !e->pvPrivateData ) continue;
		if( !( e->v.flags & FL_FAKECLIENT )) { if( getenv( "NSR_SANSARME" )) { e->v.viewmodel = 0; e->v.weaponmodel = 0; } e->v.takedamage = 0; if( e->v.health > 0 && e->v.health < 100 ) e->v.health = 100; continue; }
		if( getenv( "NSR_SANSROBOT" )) { e->v.effects |= 128; continue; } if( e->v.health <= 0 || !e->v.team || k > 3 ) continue;
		float r = vyaw * M_PI / 180, d = 130 + 40 * ( k & 1 ), l = ( k - 1.5f ) * 62; if( getenv( "NSR_COTE" )) l = atof( getenv( "NSR_COTE" )) + k * 40;
		float o[3] = { vx + cosf( r ) * d - sinf( r ) * l, vy + sinf( r ) * d + cosf( r ) * l, vz };
		if( fabsf( e->v.origin[0] - o[0] ) + fabsf( e->v.origin[1] - o[1] ) < 120 && e->v.origin[2] < vz + 2 ) o[2] = e->v.origin[2]; if( e->v.velocity[2] > 0 ) e->v.velocity[2] = 0;
		if( fabsf( e->v.origin[0] - o[0] ) + fabsf( e->v.origin[1] - o[1] ) > 6 ) eng.pfnSetOrigin( e, o );
		e->v.velocity[0] = e->v.velocity[1] = 0; e->v.takedamage = 0; e->v.angles[1] = e->v.v_angle[1] = vyaw + 150 + k * 25; e->v.angles[0] = e->v.v_angle[0] = 0; k++;
	}
	// NSR_OBJET=<fichier> : "modèle séquence distance hauteur" ; pose un modèle seul devant le joueur
	static edict_t *obj; static char ol[128]; char oo[128] = "", mo[96]; int sq; float di, ha; int am = 255; float ya = 142; const char *no = getenv( "NSR_OBJET" ); FILE *fo = ( pose || getenv( "NSR_VMODEL" )) && no ? fopen( no, "r" ) : 0;
	if( fo ) { fgets( oo, 128, fo ); fclose( fo ); }
	if( !strncmp( oo, "models/v_", 9 ) && sscanf( oo, "%95s", mo ) == 1 ) // vue à la première personne
	{
		if( obj ) obj->v.modelindex = 0;
		for( int i = 1; i <= globals->maxClients; i++ )
		{
			edict_t *e = eng.pfnPEntityOfEntIndex( i );
			if( e && !e->free && e->pvPrivateData && !( e->v.flags & FL_FAKECLIENT )) e->v.viewmodel = eng.pfnAllocString( mo );
		}
	}
	else if( strcmp( oo, ol ) && sscanf( oo, "%95s %d %f %f %d %f", mo, &sq, &di, &ha, &am, &ya ) >= 4 )
	{
		strcpy( ol, oo );
		if( !obj ) obj = eng.pfnCreateNamedEntity( eng.pfnAllocString( "info_target" ));
		float r = vyaw * M_PI / 180, p[3] = { vx + cosf( r ) * di, vy + sinf( r ) * di, vz }, q[3] = { p[0], p[1], vz - 300 }; TraceResult t; eng.pfnTraceLine( p, q, 1, obj, &t );
		p[2] = t.vecEndPos[2] + ha; eng.pfnSetModel( obj, eng.pfnSzFromIndex( eng.pfnAllocString( mo ))); obj->v.solid = 0; obj->v.movetype = 0; obj->v.sequence = sq; obj->v.framerate = getenv( "NSR_FIGE" ) ? 0 : 1; obj->v.frame = 60; obj->v.animtime = globals->time; obj->v.angles[1] = vyaw + ya; for( int k = 0; k < 4; k++ ) obj->v.controller[k] = 127;
		eng.pfnSetOrigin( obj, p ); obj->v.rendermode = am < 255 ? kRenderTransTexture : kRenderNormal; obj->v.renderamt = am; printf( "UI: objet %s sol %.0f\n", mo, t.vecEndPos[2] ); fflush( stdout );
	}
	static float next; static char lu[128];
	if( globals->time < next ) return; next = globals->time + .5;
	char l[128] = ""; const char *nom = getenv( "NSR_VUE" ); FILE *f = nom ? fopen( nom, "r" ) : 0; if( f ) { fgets( l, 128, f ); fclose( f ); }
	float x, y, z, yaw, pitch;
	if( !strcmp( l, lu ) || sscanf( l, "%f %f %f %f %f", &x, &y, &z, &yaw, &pitch ) != 5 ) return;
	for( int i = 1; i <= globals->maxClients; i++ )
	{
		edict_t *e = eng.pfnPEntityOfEntIndex( i );
		if( !e || e->free || !e->pvPrivateData || ( e->v.flags & FL_FAKECLIENT ) || e->v.team != ( getenv( "NSR_ALIEN" ) ? 2 : 1 ) || e->v.health <= 0 ) continue;
		float o[3] = { x, y, z }; eng.pfnSetOrigin( e, o ); e->v.velocity[0] = e->v.velocity[1] = e->v.velocity[2] = 0;
		e->v.angles[0] = pitch; e->v.angles[1] = yaw; e->v.angles[2] = 0; for( int k = 0; k < 3; k++ ) e->v.v_angle[k] = e->v.angles[k]; e->v.fixangle = 1;
		strcpy( lu, l ); printf( "UI: vue %s (%d bots)", l, k ); fflush( stdout ); vx = x; vy = y; vz = z; vyaw = yaw; pose = true;
	}
}

// NSR_CAMOU=<0..255> : les robots arrivent au joueur transparents, comme un alien camouflé
static int FullPack( entity_state_s *st, int e, edict_t *ent, edict_t *host, int hf, int player, unsigned char *set )
{
	int r = game.pfnAddToFullPack( st, e, ent, host, hf, player, set ); const char *c = getenv( "NSR_CAMOU" );
	if( r && c && player && ( ent->v.flags & FL_FAKECLIENT )) { st->rendermode = kRenderTransTexture; st->renderamt = atoi( c ); }
	return r;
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
	*t = game; t->pfnStartFrame = StartFrame; t->pfnAddToFullPack = FullPack;
	return r;
}
extern "C" __attribute__((visibility("default"))) int GetEntityAPI2( DLL_FUNCTIONS *t, int *v ) { return Api( "GetEntityAPI2", t, v ); }
extern "C" __attribute__((visibility("default"))) int GetEntityAPI( DLL_FUNCTIONS *t, int v )
{
	int r = ((int (*)( DLL_FUNCTIONS *, int ))dlsym( ns, "GetEntityAPI" ))( &game, v );
	*t = game; t->pfnStartFrame = StartFrame; t->pfnAddToFullPack = FullPack;
	return r;
}
