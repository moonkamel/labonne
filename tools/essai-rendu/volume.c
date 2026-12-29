// essai <carte.bsp…> : construit le volume et vérifie : rien ne dépasse vers le joueur, les faces voisines se touchent toujours, temps et taille
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <time.h>
#include "gl_volume.h"
typedef struct { float p[3], q[3]; int f; } pt_t;
static int cmp( const void *a, const void *b ) { const pt_t *x = a, *y = b; return x->p[0] < y->p[0] ? -1 : x->p[0] > y->p[0]; }
int main( int c, char **v )
{
	int bad = 0;
	for( int k = 1; k < c; k++ )
	{
		FILE *f = fopen( v[k], "rb" ); fseek( f, 0, SEEK_END ); long len = ftell( f ); rewind( f ); char *b = malloc( len ); if( fread( b, 1, len, f ) != len ) return 2; fclose( f );
		int *h = (int *)b; 
#define L(i) ( b + h[1 + 2 * (i)] )
#define N(i,s) ( h[2 + 2 * (i)] / (s) )
		float (*vx)[3] = (void *)L( 3 ), *pl = (void *)L( 1 ); unsigned short (*ed)[2] = (void *)L( 12 ); int *se = (void *)L( 13 ), nf = N( 7, 20 ), nm = N( 14, 64 ), *tex = (void *)L( 2 );
		struct { short plane, side; int first; short num, ti; unsigned char st[4]; int lo; } *fa = (void *)L( 7 );
		volface_t *vf = calloc( nf, sizeof( *vf )); float (*pt)[3] = malloc( 12 * N( 13, 4 )); int np = 0;
		for( int i = 0; i < nf; i++ )
		{
			float *P = pl + fa[i].plane * 5; vf[i].first = np; vf[i].num = fa[i].num; vf[i].plane = fa[i].plane * 2 + fa[i].side; for( int a = 0; a < 3; a++ ) vf[i].n[a] = fa[i].side ? -P[a] : P[a];
			for( int e = 0; e < fa[i].num; e++ ) { int s = se[fa[i].first + e]; memcpy( pt[np++], vx[s >= 0 ? ed[s][0] : ed[-s][1]], 12 ); }
			int *ti = (int *)( L( 6 ) + fa[i].ti * 40 ); char *name = (char *)tex + tex[1 + ti[8]]; if( tex[1 + ti[8]] < 0 ) name = "sky"; vf[i].skip = !strncasecmp( name, "sky", 3 ) || name[0] == '!' || name[0] == '{' || ( ti[9] & 1 );
		}
		for( int m = 0; m < nm; m++ ) { int *q = (int *)( L( 14 ) + m * 64 ); for( int i = q[14]; i < q[14] + q[15]; i++ ) vf[i].model = m; }
		volume_t o; clock_t t = clock(); int ok = Volume_Build( vf, nf, pt, &o ); float sec = (float)( clock() - t ) / CLOCKS_PER_SEC;
		if( !ok ) { printf( "%s RATE\n", v[k] ); bad++; continue; }
		// dépasse : un point au-delà du plan d'origine. aire : les morceaux doivent recouvrir la face d'origine
		int out = 0, holes = 0, meshed = 0, area = 0, gaps = 0, back = 0;
		for( int i = 0; i < nf; i++ )
		{
			volmesh_t *m = &o.mesh[i]; if( !m->numindex ) continue; meshed++;
			double A = 0, B = 0; float *z = pt[vf[i].first];
#define AR(S,p,q,r) { float x[3], y[3]; for( int a = 0; a < 3; a++ ) { x[a] = (q)[a] - (p)[a]; y[a] = (r)[a] - (p)[a]; } float w[3] = { x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0] }; S += ( w[0] * vf[i].n[0] + w[1] * vf[i].n[1] + w[2] * vf[i].n[2] ) / 2; }
			for( int e = 2; e < vf[i].num; e++ ) AR( A, z, pt[vf[i].first + e - 1], pt[vf[i].first + e] );
			for( int e = 0; e < m->numindex; e += 3 ) { unsigned *q = &o.index[m->firstindex + e]; double t0 = 0; AR( B, o.flat[q[0]], o.flat[q[1]], o.flat[q[2]] ); AR( t0, o.vert[q[0]].p, o.vert[q[1]].p, o.vert[q[2]].p ); if( t0 * ( A > 0 ? 1 : -1 ) < -0.02 ) back++; }
			if( fabs( A - B ) > 0.002 * fabs( A ) + 0.3 ) { area++; if( getenv( "V" )) printf( "face %d aire %.1f -> %.1f, %d cotes\n", i, A, B, vf[i].num ); }
			for( int e = m->firstvert; e < m->firstvert + m->numverts; e++ ) { float d = 0; for( int a = 0; a < 3; a++ ) d += ( o.vert[e].p[a] - o.flat[e][a] ) * vf[i].n[a]; if( d > 0.001f ) out++; }
		}
		// même point d'origine dans deux faces du même objet : même point taillé
		pt_t *q = malloc( sizeof( pt_t ) * ( o.numverts + np )); int n = 0;
		for( int i = 0; i < nf; i++ ) { volmesh_t *m = &o.mesh[i]; if( vf[i].skip ) continue; if( m->numindex ) for( int e = m->firstvert; e < m->firstvert + m->numverts; e++ ) { memcpy( q[n].p, o.flat[e], 12 ); memcpy( q[n].q, o.vert[e].p, 12 ); q[n++].f = i; } else for( int e = 0; e < vf[i].num; e++ ) { memcpy( q[n].p, pt[vf[i].first + e], 12 ); memcpy( q[n].q, q[n].p, 12 ); q[n++].f = i; } }
		qsort( q, n, sizeof( pt_t ), cmp ); int shared = 0; float worst = 0;
		for( int i = 0; i < n; i++ ) for( int e = i + 1; e < n && q[e].p[0] - q[i].p[0] < 0.02f; e++ )
		{
			if( vf[q[i].f].model != vf[q[e].f].model || fabsf( q[i].p[1] - q[e].p[1] ) > 0.02f || fabsf( q[i].p[2] - q[e].p[2] ) > 0.02f ) continue;
			float d = 0; for( int a = 0; a < 3; a++ ) d += ( q[i].q[a] - q[e].q[a] ) * ( q[i].q[a] - q[e].q[a] ); d = sqrtf( d ); shared++; if( d > 0.1f ) { gaps++; if( d > worst ) worst = d; }
		}
		printf( "%-22s %5.2f s  aretes %5d dont courbes %5d  faces taillees %5d/%5d  triangles %7d  %5.1f Mo  recul max %.2f | depasse %d aire %d retournes %d ecarts %d/%d (pire %.2f)\n", strrchr( v[k], '/' ) + 1, sec, o.numcreases, o.numrounds, meshed, nf, o.numindex / 3, ( o.numverts * 32. + o.numindex * 4. ) / 1e6, o.maxmove, out, area, back, gaps, shared, worst );
		if( out || area ) bad++;
		Volume_Free( &o ); free( q ); free( b ); free( vf ); free( pt );
	}
	return bad != 0;
}
