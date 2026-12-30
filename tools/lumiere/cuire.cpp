// cuire <carte.bsp> <sortie.lux> [rayons=64] [fort=0..1] -- <fichiers .wad...>
// Recalcule la lumière d'une carte par lancer de rayons, bien plus finement que l'original.
// Le résultat est un RAPPORT à la lumière d'origine : la luminosité moyenne de chaque coin de pièce (~2 m)
// ne change pas ; à l'intérieur, les ombres et les flaques de lumière sont celles que donnent vraiment les lampes. La carte elle-même n'est pas modifiée.
// fort > 0 (mode ambiance) : les lampes l'emportent sur la lumière diffuse et une salle peut un peu s'éloigner de sa luminosité d'origine ;
// un endroit déjà sombre ne devient jamais plus sombre, pour que personne ne puisse s'y cacher mieux qu'avant.
#include <embree4/rtcore.h>
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <array>
#include <map>
#include <string>
#include <thread>
#include <vector>
using namespace std;

struct V { float x, y, z; };
static V operator+(V a, V b) { return {a.x + b.x, a.y + b.y, a.z + b.z}; }
static V operator-(V a, V b) { return {a.x - b.x, a.y - b.y, a.z - b.z}; }
static V operator*(V a, float k) { return {a.x * k, a.y * k, a.z * k}; }
static V operator*(V a, V b) { return {a.x * b.x, a.y * b.y, a.z * b.z}; }
static float dot(V a, V b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V cross(V a, V b) { return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x}; }
static float len(V a) { return sqrtf(dot(a, a)); }
static V norm(V a) { float l = len(a); return l > 0 ? a * (1 / l) : a; }
static float lum(V c) { return c.x * .3f + c.y * .59f + c.z * .11f; }

struct Rng { uint32_t s; float f() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return (s >> 8) * (1.f / 16777216); } };
static uint32_t hash32(uint32_t x) { x ^= x >> 16; x *= 0x7feb352d; x ^= x >> 15; x *= 0x846ca68b; x ^= x >> 16; return x | 1; }

struct Tex { string name; int w = 16, h = 16; V avg{.18f, .18f, .18f}, glow{0, 0, 0}; vector<uint8_t> mask; bool sky = false, skip = false, holes = false, emits = false; int group = -1; };
struct Face { int tex, first, num, side, lightofs, smin, tmin, lw, lh, model; uint8_t styles[4]; V n, S, T, org; float so, to; V o, ds, dt; bool lit = false, solid = false, bake = false; vector<V> poly; };
struct Light { V p, n, col; float r, c1, c2, area; V e1, e2; int group; int kind; }; // kind 0 point, 1 spot, 2 surface

static vector<uint8_t> file(const char *p) { vector<uint8_t> b; if (FILE *f = fopen(p, "rb")) { fseek(f, 0, SEEK_END); b.resize(ftell(f)); rewind(f); if (fread(b.data(), 1, b.size(), f) != b.size()) b.clear(); fclose(f); } return b; }
template <class T> static T rd(const vector<uint8_t> &b, size_t o) { T v{}; if (o + sizeof(T) <= b.size()) memcpy(&v, &b[o], sizeof(T)); return v; }
static string low(string s) { for (auto &c : s) c = tolower(c); return s; }

static vector<uint8_t> B;
static int lump(int i) { return rd<int>(B, 4 + 8 * i); }
static int lumplen(int i) { return rd<int>(B, 8 + 8 * i); }
static vector<Tex> tex;
static vector<Face> faces;
static vector<Light> lights;
static RTCScene scene;
static vector<int> primface;
static V sundir{0, 0, -1}, suncol{0, 0, 0}, skycol{0, 0, 0};
static bool hassun = false;
static float kind_[64]; // intensité ajustée de chaque groupe ; 0 rebonds, 1 lampes, 2 soleil, 3 ciel, 4+ textures lumineuses
static int groups = 4;

template <class F> static void par(int n, F f) { atomic<int> i{0}; vector<thread> t; for (unsigned k = 0; k < max(1u, thread::hardware_concurrency()); k++) t.emplace_back([&] { for (int j; (j = i++) < n;) f(j); }); for (auto &x : t) x.join(); }

static void readmip(Tex &t, const vector<uint8_t> &b, size_t o)
{
	t.w = rd<int>(b, o + 16); t.h = rd<int>(b, o + 20);
	size_t p = o + rd<int>(b, o + 24), n = (size_t)t.w * t.h;
	if (t.w <= 0 || t.h <= 0 || t.w > 4096 || t.h > 4096 || p + n * 85 / 64 + 2 + 768 > b.size()) return;
	const uint8_t *pal = &b[p + n * 85 / 64 + 2];
	V s{0, 0, 0}, g{0, 0, 0}; float cnt = 0, gw = 0;
	if (t.holes) t.mask.assign(n, 1);
	for (size_t i = 0; i < n; i++)
	{
		int c = b[p + i];
		if (t.holes && c == 255) { t.mask[i] = 0; continue; }
		V q{pal[c * 3] / 255.f, pal[c * 3 + 1] / 255.f, pal[c * 3 + 2] / 255.f}; q = q * q;
		float m = max(q.x, max(q.y, q.z)), k = m * m; s = s + q; cnt++; g = g + q * k; gw += k;
	}
	if (cnt) s = s * (1 / cnt);
	t.avg = {min(s.x, .8f), min(s.y, .8f), min(s.z, .8f)}; if (cnt) t.glow = g * (1 / cnt);
}

static V orig(const Face &f, float s, float t) // lumière d'origine, linéaire, au point (s,t)
{
	float u = min(max((s - f.smin) / 16, 0.f), f.lw - 1.f), v = min(max((t - f.tmin) / 16, 0.f), f.lh - 1.f);
	int x = min((int)u, max(f.lw - 2, 0)), y = min((int)v, max(f.lh - 2, 0)); float a = u - x, b = v - y; V r{0, 0, 0};
	size_t o = lump(8) + f.lightofs;
	for (int j = 0; j < 2; j++) for (int i = 0; i < 2; i++)
	{
		float w = (i ? a : 1 - a) * (j ? b : 1 - b); if (w <= 0) continue;
		size_t q = o + 3 * (min(y + j, f.lh - 1) * f.lw + min(x + i, f.lw - 1)); if (q + 3 > B.size()) continue;
		V c{B[q] / 255.f, B[q + 1] / 255.f, B[q + 2] / 255.f}; r = r + c * c * w;
	}
	return r;
}

static bool hole(const Face &f, V p) { const Tex &t = tex[f.tex]; if (t.mask.empty()) return false; V q = p - f.org; int s = (int)floorf(dot(q, f.S) + f.so) % t.w, u = (int)floorf(dot(q, f.T) + f.to) % t.h; if (s < 0) s += t.w; if (u < 0) u += t.h; return !t.mask[u * t.w + s]; }

static void filter(const RTCFilterFunctionNArguments *a)
{
	auto *r = (RTCRay *)a->ray; auto *h = (RTCHit *)a->hit; const Face &f = faces[primface[h->primID]];
	if (tex[f.tex].mask.empty()) return;
	V p{r->org_x + r->dir_x * r->tfar, r->org_y + r->dir_y * r->tfar, r->org_z + r->dir_z * r->tfar}; if (hole(f, p)) a->valid[0] = 0;
}

static int trace(V o, V d, float far, float &t, V &n)
{
	RTCRayHit q; q.ray = {}; q.ray.org_x = o.x; q.ray.org_y = o.y; q.ray.org_z = o.z; q.ray.dir_x = d.x; q.ray.dir_y = d.y; q.ray.dir_z = d.z;
	q.ray.tnear = 0; q.ray.tfar = far; q.ray.mask = ~0u; q.hit.geomID = RTC_INVALID_GEOMETRY_ID; rtcIntersect1(scene, &q);
	if (q.hit.geomID == RTC_INVALID_GEOMETRY_ID) return -1;
	t = q.ray.tfar; n = {q.hit.Ng_x, q.hit.Ng_y, q.hit.Ng_z}; return primface[q.hit.primID];
}
static bool blocked(V a, V d, float far)
{
	RTCRay q = {}; q.org_x = a.x; q.org_y = a.y; q.org_z = a.z; q.dir_x = d.x; q.dir_y = d.y; q.dir_z = d.z; q.tnear = 0; q.tfar = far; q.mask = ~0u; rtcOccluded1(scene, &q); return q.tfar < 0;
}
static void basis(V n, V &a, V &b) { a = norm(fabsf(n.z) < .9f ? cross(n, {0, 0, 1}) : cross(n, {1, 0, 0})); b = cross(n, a); }

// contribution d'une lampe sans obstacle ; d : direction vers elle, r : distance
static V unshadowed(const Light &l, V p, V n, V q, V &d, float &r)
{
	V v = q - p; r = len(v); if (r < 1) r = 1; d = v * (1 / r); float c = dot(d, n); if (c <= 0) return {0, 0, 0};
	float k = c / max(r * r, 100.f);
	if (l.kind == 1) { float s = -dot(d, l.n); if (s <= l.c2) return {0, 0, 0}; k *= s; if (s < l.c1) k *= (s - l.c2) / max(l.c1 - l.c2, .001f); }
	if (l.kind == 2) { float s = -dot(d, l.n); if (s <= 0) return {0, 0, 0}; k = c * s * l.area / (3.1416f * max(r * r, l.area * .3f)); }
	return l.col * k;
}
static V sample(const Light &l, Rng &g) { if (l.kind == 2) return l.p + l.e1 * (g.f() - .5f) + l.e2 * (g.f() - .5f); float z = g.f() * 2 - 1, a = g.f() * 6.2832f, s = sqrtf(1 - z * z) * 5; return l.p + V{cosf(a) * s, sinf(a) * s, z * 5}; }

struct Acc { V e{0, 0, 0}, dir{0, 0, 0}; void add(V c, V d) { e = e + c; dir = dir + d * lum(c); } };

// lampes qui peuvent compter dans chaque case de l'espace
static V cellmin; static int cn[3]; static const float CELL = 96; static vector<vector<int>> cells;
static const vector<int> &cellof(V p) { int i[3] = {(int)((p.x - cellmin.x) / CELL), (int)((p.y - cellmin.y) / CELL), (int)((p.z - cellmin.z) / CELL)}; for (int k = 0; k < 3; k++) i[k] = min(max(i[k], 0), cn[k] - 1); return cells[(i[2] * cn[1] + i[1]) * cn[0] + i[0]]; }

static void direct(V p, V n, int rays, Rng &g, Acc &out)
{
	const vector<int> &c = cellof(p); static thread_local vector<float> cdf; cdf.resize(c.size()); static thread_local vector<float> wraw; wraw.resize(c.size()); float wt[6] = {0}; float sum = 0; V d; float r;
	for (size_t i = 0; i < c.size(); i++) { const Light &l = lights[c[i]]; float w = lum(unshadowed(l, p, n, l.p, d, r)), q2 = max(dot(l.p - p, l.p - p), l.kind == 2 ? l.area * .3f : 100.f); // une lampe vue de biais garde une chance réelle d'être tirée
		float R = sqrtf(l.area) * .75f + 6; if (dot(l.p - p, n) < -R || (l.kind == 2 && dot(p - l.p, l.n) < -R)) w = 0; else w = max(w, lum(l.col) * (l.kind == 2 ? l.area / 3.1416f : l.kind == 1 && w <= 0 ? .0f : 1) / q2 * .12f);
		wraw[i] = sqrtf(w * kind_[l.group]); sum += wraw[i]; cdf[i] = sum; }
	// les lampes dominantes sont toutes essayées ; seul le reste est tiré au sort (sinon : taches nuageuses sur les murs)
	int top[6], nt = 0; for (size_t i = 0; i < c.size(); i++) { float w = wraw[i]; if (w <= 0 || (nt == 6 && w <= wt[5])) continue; int j = nt < 6 ? nt++ : 5; for (; j > 0 && wt[j - 1] < w; j--) { top[j] = top[j - 1]; wt[j] = wt[j - 1]; } top[j] = (int)i; wt[j] = w; }
	for (int j = 0; j < nt; j++) { const Light &l = lights[c[top[j]]]; V q = sample(l, g), e = unshadowed(l, p, n, q, d, r) * kind_[l.group]; if (lum(e) > 0 && !blocked(p, d, r - (l.kind == 2 ? 2.f : 0.5f))) out.add(e, d); }
	if (nt) { sum = 0; for (size_t i = 0; i < c.size(); i++) { bool t = false; for (int j = 0; j < nt; j++) t |= top[j] == (int)i; float w = wraw[i]; if (!t) sum += w; cdf[i] = sum; } }
	if (sum > 0) { float u0 = g.f(); size_t i = 0; for (int k = 0; k < rays; k++)
	{
		float u = (k + u0) / rays * sum; while (i + 1 < c.size() && cdf[i] < u) i++;
		const Light &l = lights[c[i]]; float pr = (cdf[i] - (i ? cdf[i - 1] : 0)) / sum; V q = sample(l, g); V e = unshadowed(l, p, n, q, d, r) * (kind_[l.group] / (pr * rays));
		if (lum(e) <= 0 || blocked(p, d, r - (l.kind == 2 ? 2.f : 0.5f))) continue;
		out.add(e, d);
	} }
	if (hassun && kind_[2] > 0) { V L = sundir * -1.f; int m = max(rays / 4, 1); for (int k = 0; k < m; k++) { V j = norm(L + V{g.f() - .5f, g.f() - .5f, g.f() - .5f} * .035f); float q = dot(j, n); if (q <= 0) break; float t; V hn; int f = trace(p, j, 1e5f, t, hn); if (f >= 0 && tex[faces[f].tex].sky) out.add(suncol * (kind_[2] * q / m), j); } }
}

// lumière renvoyée par le reste de la salle (déjà connue : c'est celle d'origine) et par le ciel
static float indirect(V p, V n, int rays, Rng &g, V *bounce, V *sky, Acc *out)
{
	V a, b; basis(n, a, b); float u0 = g.f(), v0 = g.f(); int bad = 0; V B0{0, 0, 0}, S0{0, 0, 0};
	for (int k = 0; k < rays; k++)
	{
		float u = fmodf((k + .5f) / rays + u0 / rays, 1), v = fmodf(k * .61803399f + v0, 1) * 6.2832f, r = sqrtf(u); V d = a * (cosf(v) * r) + b * (sinf(v) * r) + n * sqrtf(max(1 - u, 0.f)); float t; V hn;
		int fi = trace(p, d, 1e5f, t, hn); if (fi < 0) { bad++; continue; }
		const Face &f = faces[fi]; const Tex &x = tex[f.tex];
		if (x.sky) { S0 = S0 + skycol; if (out) out->add(skycol * (kind_[3] / rays), d); continue; }
		if (dot(f.n, d) > 0 && x.mask.empty()) { bad++; continue; }
		if (!f.lit || x.emits) continue;
		V h = p + d * t - f.org, c = orig(f, dot(h, f.S) + f.so, dot(h, f.T) + f.to) * x.avg; B0 = B0 + c; if (out) { float lc = lum(c); if (lc > .35f) c = c * (.35f / lc); } if (out) out->add(c * (kind_[0] / rays), d);
	}
	if (bounce) *bounce = B0 * (1.f / rays); if (sky) *sky = S0 * (1.f / rays); return bad / (float)rays;
}

// ramène un point dans le polygone de la face (les points de lumière débordent des bords)
static V inside(const Face &f, V p, float in)
{
	for (int it = 0; it < 3; it++) { bool ok = true; size_t m = f.poly.size(); for (size_t i = 0; i < m; i++) { V a = f.poly[i], e = norm(f.poly[(i + 1) % m] - a), k = cross(f.n, e); float d = dot(p - a, k); if (d < in) { p = p + k * (in - d); ok = false; } } if (ok) break; }
	return p;
}

// 5) sondes : ce qu'on voit depuis chaque point d'une grille, dans toutes les directions. Sert aux reflets et à l'éclairage des personnages.
static V octdir(float x, float y) { V d{x, y, 1 - fabsf(x) - fabsf(y)}; if (d.z < 0) { float a = (1 - fabsf(y)) * (x >= 0 ? 1 : -1), b = (1 - fabsf(x)) * (y >= 0 ? 1 : -1); d.x = a; d.y = b; } return norm(d); }
static const int PN = 24, PB = PN + 2, IN = 8, IB = IN + 2; // image nette, et version très floue
static void probes(const char *path, V lo, V hi, int rays)
{
	const float C = 128; int d[3]; V o = lo; float e[3] = {hi.x - lo.x, hi.y - lo.y, hi.z - lo.z}; for (int k = 0; k < 3; k++) d[k] = (int)ceilf(e[k] / C) + 1; int nc = d[0] * d[1] * d[2];
	vector<V> pos(nc); vector<uint8_t> ok(nc, 0);
	par(nc, [&](int i) {
		V c = o + V{(float)(i % d[0]), (float)(i / d[0] % d[1]), (float)(i / d[0] / d[1])} * C; Rng g{hash32(i * 97 + 11)}; float best = 0;
		for (int t = 0; t < 40; t++) { V p = t ? c + V{g.f() - .5f, g.f() - .5f, g.f() - .5f} * (C * .9f) : c; float mn = 1e9; int bad = 0; for (int k = 0; k < 26; k++) { V r = norm({g.f() - .5f, g.f() - .5f, g.f() - .5f}), n; float tt; int f = trace(p, r, 1e5f, tt, n); if (f < 0 || (dot(faces[f].n, r) > 0 && tex[faces[f].tex].mask.empty())) { bad++; continue; } mn = min(mn, tt); } if (bad > 1) continue; float q = min(mn, 40.f) - len(p - c) * .15f + 30; if (q > best && mn > 6) { best = q; pos[i] = p; ok[i] = 1; } }
	});
	vector<int> id(nc, 0), list; for (int i = 0; i < nc; i++) if (ok[i] && list.size() < 6000) { list.push_back(i); id[i] = list.size(); }
	int per = 2048 / PB, rows = ((int)list.size() + per - 1) / per, irow = ((int)list.size() + 2048 / IB - 1) / (2048 / IB), H = rows * PB + irow * IB; vector<uint8_t> img((size_t)2048 * H * 4, 0);
	par(list.size(), [&](int q) {
		V p = pos[list[q]]; Rng g{hash32(q * 13 + 5)}; vector<V> col(PN * PN); vector<float> dep(PN * PN); int m = max(rays / 4, 8);
		for (int y = 0; y < PN; y++) for (int x = 0; x < PN; x++) { V a{0, 0, 0}; float ds = 0; for (int k = 0; k < m; k++) { V r = octdir((x + g.f()) / PN * 2 - 1, (y + g.f()) / PN * 2 - 1), n; float t; int fi = trace(p, r, 1e5f, t, n); if (fi < 0) continue; ds += min(t, 510.f); const Face &f = faces[fi]; const Tex &X = tex[f.tex]; if (X.sky) { a = a + skycol * kind_[3]; continue; } if (X.emits) { a = a + X.glow * (1.6f / max(lum(X.glow), .15f)) ; continue; } if (!f.lit) continue; V h = p + r * t - f.org; a = a + orig(f, dot(h, f.S) + f.so, dot(h, f.T) + f.to) * X.avg; } col[y * PN + x] = a * (1.f / m); dep[y * PN + x] = ds / m; }
		auto put = [&](int X, int Y, V c, float w) { uint8_t *u = &img[((size_t)Y * 2048 + X) * 4]; auto en = [&](float v) { return (uint8_t)min(sqrtf(max(v, 0.f) / 4) * 255 + g.f() * .99f, 255.f); }; u[0] = en(c.x); u[1] = en(c.y); u[2] = en(c.z); u[3] = (uint8_t)(min(w, 510.f) / 2); };
		// bord : le point voisin de l'autre côté du pli, pour un filtrage sans couture
		auto wrap = [](int &x, int &y, int n) { if (x < 0) { x = 0; y = n - 1 - y; } else if (x >= n) { x = n - 1; y = n - 1 - y; } if (y < 0) { y = 0; x = n - 1 - x; } else if (y >= n) { y = n - 1; x = n - 1 - x; } };
		int bx = q % per * PB, by = q / per * PB; for (int y = -1; y <= PN; y++) for (int x = -1; x <= PN; x++) { int u = x, v = y; wrap(u, v, PN); put(bx + 1 + x, by + 1 + y, col[v * PN + u], dep[v * PN + u]); }
		vector<V> ir(IN * IN); for (int y = 0; y < IN; y++) for (int x = 0; x < IN; x++) { V n = octdir((x + .5f) / IN * 2 - 1, (y + .5f) / IN * 2 - 1), a{0, 0, 0}; float w = 0; for (int j = 0; j < PN; j++) for (int i = 0; i < PN; i++) { V r = octdir((i + .5f) / PN * 2 - 1, (j + .5f) / PN * 2 - 1); float k = max(dot(r, n), 0.f); a = a + col[j * PN + i] * k; w += k; } ir[y * IN + x] = a * (1 / w); }
		int ip = 2048 / IB, ix = q % ip * IB, iy = rows * PB + q / ip * IB; for (int y = -1; y <= IN; y++) for (int x = -1; x <= IN; x++) { int u = x, v = y; wrap(u, v, IN); put(ix + 1 + x, iy + 1 + y, ir[v * IN + u], 0); }
	});
	FILE *f = fopen(path, "ab"); if (!f) return; int32_t h[8] = {0x52505352, d[0], d[1], d[2], (int)list.size(), rows * PB, H, 0}; float og[4] = {o.x, o.y, o.z, C}; fwrite(h, 4, 8, f); fwrite(og, 4, 4, f); vector<uint16_t> id16(id.begin(), id.end()); fwrite(id16.data(), 2, nc, f); vector<V> ps; for (int i : list) ps.push_back(pos[i]); fwrite(ps.data(), 12, ps.size(), f); fwrite(img.data(), 1, img.size(), f); fclose(f);
	fprintf(stderr, "%zu sondes, grille %d x %d x %d\n", list.size(), d[0], d[1], d[2]);
}

int main(int argc, char **argv)
{
	if (argc < 3) return 1;
	int rays = 64, a = 3; if (a < argc && strcmp(argv[a], "--")) rays = atoi(argv[a++]); float fort = 0; if (a < argc && strcmp(argv[a], "--")) fort = atof(argv[a++]);
	B = file(argv[1]); if (B.size() < 124 || rd<int>(B, 0) != 30) { fprintf(stderr, "carte illisible\n"); return 1; }
	map<string, pair<int, size_t>> wad; vector<vector<uint8_t>> W;
	for (a++; a < argc; a++) { W.push_back(file(argv[a])); auto &w = W.back(); int n = rd<int>(w, 4), o = rd<int>(w, 8); for (int i = 0; i < n; i++) { size_t e = o + 32 * i; if (e + 32 > w.size() || w[e + 12] != 0x43) continue; char nm[17] = {0}; memcpy(nm, &w[e + 16], 16); wad.insert({low(nm), {(int)W.size() - 1, (size_t)rd<int>(w, e)}}); } }

	int nt = rd<int>(B, lump(2)), missing = 0;
	for (int i = 0; i < nt; i++)
	{
		Tex t; int o = rd<int>(B, lump(2) + 4 + 4 * i); size_t p = lump(2) + (size_t)max(o, 0); char nm[17] = {0}; if (o >= 0 && p + 40 < B.size()) memcpy(nm, &B[p], 16); t.name = low(nm);
		t.holes = t.name[0] == '{'; t.sky = t.name == "sky"; t.skip = t.name == "null" || t.name == "aaatrigger" || t.name == "clip" || t.name == "hint" || t.name == "skip" || t.name == "origin" || t.name == "nobuild";
		if (o >= 0) { t.w = rd<int>(B, p + 16); t.h = rd<int>(B, p + 20); if (rd<int>(B, p + 24)) readmip(t, B, p); else if (wad.count(t.name)) { auto &q = wad[t.name]; readmip(t, W[q.first], q.second); } else if (!t.sky && !t.skip) missing++; }
		static const char *hint[] = {"light", "lite", "lamp", "neon", "spot"}; bool g = t.name[0] == '~' || t.name[0] == '+'; for (auto h : hint) if (t.name.find(h) != string::npos) g = true;
		if (g && !t.holes && lum(t.glow) > .004f) t.emits = true;
		tex.push_back(t);
	}
	// entités : lampes et objets fixes
	map<int, pair<string, V>> modelent; string E((char *)&B[lump(0)], lumplen(0));
	for (size_t p = 0; (p = E.find('{', p)) != string::npos;)
	{
		size_t q = E.find('}', p); map<string, string> k; string s = E.substr(p, q - p); p = q; size_t i = 0; vector<string> w;
		while ((i = s.find('"', i)) != string::npos) { size_t j = s.find('"', i + 1); if (j == string::npos) break; w.push_back(s.substr(i + 1, j - i - 1)); i = j + 1; }
		for (size_t j = 0; j + 1 < w.size(); j += 2) k[w[j]] = w[j + 1];
		string c = k["classname"]; V o{0, 0, 0}; sscanf(k["origin"].c_str(), "%f %f %f", &o.x, &o.y, &o.z);
		if (k["model"][0] == '*') modelent[atoi(k["model"].c_str() + 1)] = {c + ((atoi(k["rendermode"].c_str()) == 0 || atoi(k["rendermode"].c_str()) == 4) ? "" : "/transparent"), o};
		if (c != "light" && c != "light_spot" && c != "light_environment") continue;
		if (atoi(k["style"].c_str()) || !k["targetname"].empty()) continue; // lampe qui s'allume ou clignote
		float v[4] = {255, 255, 255, 200}; int n = sscanf(k["_light"].c_str(), "%f %f %f %f", v, v + 1, v + 2, v + 3); if (n == 1) v[1] = v[2] = v[0]; if (v[3] <= 0) continue;
		V col = V{v[0] / 255, v[1] / 255, v[2] / 255}; col = col * col * v[3]; float ang[3] = {0, 0, 0}; sscanf(k["angles"].c_str(), "%f %f %f", ang, ang + 1, ang + 2);
		float pitch = k.count("pitch") ? atof(k["pitch"].c_str()) : ang[0], yaw = ang[1] * .0174533f; pitch *= .0174533f; V dir{cosf(yaw) * cosf(pitch), sinf(yaw) * cosf(pitch), sinf(pitch)};
		if (c == "light_environment") { hassun = true; sundir = dir; suncol = col * (1 / 200.f); skycol = suncol; float d[4]; if (sscanf(k["_diffuse_light"].c_str(), "%f %f %f %f", d, d + 1, d + 2, d + 3) >= 3) skycol = V{d[0] * d[0], d[1] * d[1], d[2] * d[2]} * (1 / 65025.f); continue; }
		Light l{}; l.p = o; l.n = dir; l.col = col * 60; l.kind = c == "light_spot"; l.group = 1; float c1 = atof(k["_cone"].c_str()), c2 = atof(k["_cone2"].c_str()); if (c1 <= 0) c1 = 10; if (c2 < c1) c2 = c1; l.c1 = cosf(c1 * .0174533f); l.c2 = cosf(c2 * .0174533f); lights.push_back(l);
	}
	// faces
	int nf = lumplen(7) / 20; faces.resize(nf); int nm = lumplen(14) / 64; vector<V> org(nm, V{0, 0, 0}); vector<int> fm(nf, 0), use(nm, 0); use[0] = 3;
	for (int m = 1; m < nm; m++) { auto &e = modelent[m]; org[m] = e.second; string c = e.first; bool fixed = c == "func_wall" || c == "func_illusionary" || c == "func_seethrough" || c == "func_breakable" || c == "func_button" || c == "func_weldable"; use[m] = fixed ? (c == "func_wall" || c == "func_seethrough" ? 3 : 1) : 0; }
	for (int m = 0; m < nm; m++) { int f = rd<int>(B, lump(14) + 64 * m + 56), n = rd<int>(B, lump(14) + 64 * m + 60); for (int i = f; i < f + n && i < nf; i++) fm[i] = m; }
	vector<V> verts; vector<unsigned> idx;
	for (int i = 0; i < nf; i++)
	{
		Face &f = faces[i]; size_t o = lump(7) + 20 * i; int pl = rd<uint16_t>(B, o); f.side = rd<uint16_t>(B, o + 2); f.first = rd<int>(B, o + 4); f.num = rd<uint16_t>(B, o + 8); int ti = rd<uint16_t>(B, o + 10); memcpy(f.styles, &B[o + 12], 4); f.lightofs = rd<int>(B, o + 16);
		size_t po = lump(1) + 20 * pl, to = lump(6) + 40 * ti; f.n = rd<V>(B, po); if (f.side) f.n = f.n * -1.f; f.S = rd<V>(B, to); f.so = rd<float>(B, to + 12); f.T = rd<V>(B, to + 16); f.to = rd<float>(B, to + 28); f.tex = min(rd<int>(B, to + 32), nt - 1); int fl = rd<int>(B, to + 36); f.model = fm[i]; f.org = org[fm[i]];
		float s0 = 1e9, s1 = -1e9, t0 = 1e9, t1 = -1e9;
		for (int j = 0; j < f.num; j++) { int e = rd<int>(B, lump(13) + 4 * (f.first + j)); int v = rd<uint16_t>(B, lump(12) + 4 * abs(e) + (e < 0 ? 2 : 0)); V p = rd<V>(B, lump(3) + 12 * v); double s = (double)p.x * f.S.x + (double)p.y * f.S.y + (double)p.z * f.S.z + f.so, t = (double)p.x * f.T.x + (double)p.y * f.T.y + (double)p.z * f.T.z + f.to; s0 = min(s0, (float)s); s1 = max(s1, (float)s); t0 = min(t0, (float)t); t1 = max(t1, (float)t); f.poly.push_back(p + f.org); }
		V area{0, 0, 0}; for (int j = 2; j < f.num; j++) area = area + cross(f.poly[j - 1] - f.poly[0], f.poly[j] - f.poly[0]); // toute la face : trois points peuvent être alignés
		if (dot(area, f.n) < 0) reverse(f.poly.begin(), f.poly.end());
		f.smin = (int)floorf(s0 / 16) * 16; f.tmin = (int)floorf(t0 / 16) * 16; f.lw = (int)ceilf(s1 / 16) - f.smin / 16 + 1; f.lh = (int)ceilf(t1 / 16) - f.tmin / 16 + 1;
		const Tex &x = tex[f.tex]; f.lit = f.lightofs >= 0 && f.styles[0] == 0 && !(fl & 1) && !x.sky && !x.skip && x.name[0] != '!' && x.name.substr(0, 5) != "water" && x.name.substr(0, 5) != "laser" && f.lw * f.lh < 20000;
		// passage inverse (s,t) -> monde
		V c = cross(f.S, f.T); float det = dot(c, f.n); if (fabsf(det) < 1e-6f) f.lit = false; else { V a_ = cross(f.T, f.n) * (1 / det), b_ = cross(f.n, f.S) * (1 / det); f.ds = a_; f.dt = b_; float pd = dot(f.poly[0] - f.org, f.n); f.o = f.org + c * (pd / det) - a_ * f.so - b_ * f.to; }
		bool transparent = modelent.count(f.model) && modelent[f.model].first.find('/') != string::npos;
		if ((use[f.model] & 2) && !transparent && !x.skip && x.name[0] != '!') { f.solid = true; unsigned b = verts.size(); for (V p : f.poly) verts.push_back(p); for (size_t j = 2; j < f.poly.size(); j++) { idx.insert(idx.end(), {b, b + (unsigned)j - 1, b + (unsigned)j}); primface.push_back(i); } }
		if (!use[f.model]) f.lit = false; f.bake = f.lit && !x.emits; // les néons gardent leur éclat
	}
	RTCDevice dev = rtcNewDevice(nullptr); scene = rtcNewScene(dev); RTCGeometry geo = rtcNewGeometry(dev, RTC_GEOMETRY_TYPE_TRIANGLE);
	memcpy(rtcSetNewGeometryBuffer(geo, RTC_BUFFER_TYPE_VERTEX, 0, RTC_FORMAT_FLOAT3, 12, verts.size() + 1), verts.data(), verts.size() * 12); memcpy(rtcSetNewGeometryBuffer(geo, RTC_BUFFER_TYPE_INDEX, 0, RTC_FORMAT_UINT3, 12, idx.size() / 3), idx.data(), idx.size() * 4);
	rtcSetGeometryOccludedFilterFunction(geo, filter); rtcSetGeometryIntersectFilterFunction(geo, filter); rtcSetSceneFlags(scene, RTC_SCENE_FLAG_ROBUST); rtcCommitGeometry(geo); rtcAttachGeometry(scene, geo); rtcCommitScene(scene);

	// surfaces lumineuses, en carrés de 48 unités au plus
	for (auto &f : faces)
	{
		Tex &x = tex[f.tex]; if (!x.emits || f.model || x.skip || fabsf(dot(cross(f.S, f.T), f.n)) < 1e-6f) continue;
		if (x.group < 0) { if (groups >= 40) continue; x.group = groups++; }
		V u = norm(f.poly[1] - f.poly[0]), v = cross(f.n, u); float a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9; for (V p : f.poly) { float s = dot(p, u), t = dot(p, v); a0 = min(a0, s); a1 = max(a1, s); b0 = min(b0, t); b1 = max(b1, t); }
		int na = max(1, (int)ceilf((a1 - a0) / 48)), nb = max(1, (int)ceilf((b1 - b0) / 48)); float da = (a1 - a0) / na, db = (b1 - b0) / nb, pd = dot(f.poly[0], f.n);
		for (int i = 0; i < na; i++) for (int j = 0; j < nb; j++) { V p = u * (a0 + (i + .5f) * da) + v * (b0 + (j + .5f) * db) + f.n * pd; if (len(inside(f, p, 0) - p) > 1) continue; Light l{}; l.kind = 2; l.p = p + f.n * .5f; l.n = f.n; l.e1 = u * da; l.e2 = v * db; l.area = da * db; l.col = x.glow; l.group = x.group; lights.push_back(l); }
	}
	for (auto &k : kind_) k = 1;
	V lo{1e9, 1e9, 1e9}, hi{-1e9, -1e9, -1e9}; for (V p : verts) { lo = {min(lo.x, p.x), min(lo.y, p.y), min(lo.z, p.z)}; hi = {max(hi.x, p.x), max(hi.y, p.y), max(hi.z, p.z)}; }

	// 1) ajuste l'intensité de chaque famille de lampes sur la lumière d'origine
	vector<pair<int, int>> lx; for (int i = 0; i < nf; i++) if (faces[i].lit) for (int j = 0; j < faces[i].lw * faces[i].lh; j++) lx.push_back({i, j});
	if (lx.empty()) { fprintf(stderr, "aucune lumiere\n"); return 1; }
	int ns = min<int>(6000, lx.size()); vector<vector<float>> D(ns, vector<float>(groups, 0)); vector<float> Y(ns);
	auto at = [](const Face &f, float s, float t, float in) { return inside(f, f.o + f.ds * s + f.dt * t, in) + f.n * .6f; };
	par(ns, [&](int i) {
		Rng g{hash32(i * 7919 + 3)}; auto q = lx[(size_t)(g.f() * lx.size()) % lx.size()]; const Face &f = faces[q.first]; float s = f.smin + 16.f * (q.second % f.lw), t = f.tmin + 16.f * (q.second / f.lw); V p = at(f, s, t, 1), b, sk;
		if (indirect(p, f.n, 200, g, &b, &sk, nullptr) > .3f) { Y[i] = -1; return; }
		V o = orig(f, s, t); if (max(o.x, max(o.y, o.z)) > .98f) { Y[i] = -1; return; } Y[i] = lum(o); D[i][0] = lum(b); D[i][3] = lum(sk);
		for (auto &l : lights) { V d; float r; if (lum(unshadowed(l, p, f.n, l.p, d, r)) < 1e-5f) continue; float e = 0; for (int k = 0; k < 4; k++) { V u = sample(l, g); float w = lum(unshadowed(l, p, f.n, u, d, r)); if (w > 0 && !blocked(p, d, r - (l.kind == 2 ? 2.f : .5f))) e += w / 4; } D[i][l.group] += e; }
		if (hassun) { V L = sundir * -1.f; float c = dot(L, f.n), tt; V hn; if (c > 0) { int h = trace(p, L, 1e5f, tt, hn); if (h >= 0 && tex[faces[h].tex].sky) D[i][2] = lum(suncol) * c; } }
	});
	{ // moindres carrés positifs, erreur relative ; les rebonds restent entre 0,5 et 1,6
		vector<double> k(groups, .3), hh(groups, 1e-9); vector<double> w(ns, 0); for (int i = 0; i < ns; i++) if (Y[i] >= 0) w[i] = 1 / (Y[i] + .03); k[0] = 1;
		vector<double> r(ns, 0); for (int i = 0; i < ns; i++) { double e = 0; for (int j = 0; j < groups; j++) e += k[j] * D[i][j]; r[i] = (Y[i] - e) * w[i]; }
		for (int it = 0; it < 300; it++) for (int j = 0; j < groups; j++) { double num = 0, den = 1e-9; for (int i = 0; i < ns; i++) if (w[i] > 0) { double h = max(.05, min(1., .5 / (fabs(r[i]) + 1e-6))), x = D[i][j] * w[i]; num += h * x * r[i]; den += h * x * x; } double nk = max(0., k[j] + num / den); if (j == 0) nk = min(max(nk, .5), 1.6); double dk = nk - k[j]; k[j] = nk; if (dk) for (int i = 0; i < ns; i++) r[i] -= dk * D[i][j] * w[i]; }
		double er = 0, n = 0; for (int i = 0; i < ns; i++) if (w[i] > 0) { er += min(fabs(r[i]), 3.); n++; } for (int j = 0; j < groups; j++) kind_[j] = k[j] * (j ? 1 : .75); // un peu moins de lumière ambiante : les ombres se voient
		fprintf(stderr, "ajustement: rebonds %.2f lampes %.2f soleil %.2f ciel %.2f, ecart moyen %.2f, %d textures lumineuses, %zu lampes, %d textures absentes\n", k[0], k[1], k[2], k[3], er / max(n, 1.), groups - 4, lights.size(), missing);
		for (auto &t : tex) if (t.group >= 0) fprintf(stderr, " %s %.2f", t.name.c_str(), k[t.group]); fprintf(stderr, "\n");
	}
	// 2) lampes utiles par case
	cellmin = lo; for (int k = 0; k < 3; k++) cn[k] = max(1, (int)(((k == 0 ? hi.x - lo.x : k == 1 ? hi.y - lo.y : hi.z - lo.z)) / CELL) + 1); cells.resize((size_t)cn[0] * cn[1] * cn[2]);
	par(cells.size(), [&](int i) { V c = lo + V{(i % cn[0] + .5f) * CELL, (i / cn[0] % cn[1] + .5f) * CELL, (i / cn[0] / cn[1] + .5f) * CELL}; vector<pair<float, int>> v; for (size_t j = 0; j < lights.size(); j++) { const Light &l = lights[j]; if (kind_[l.group] <= 0) continue; float r = max(len(l.p - c) - CELL * .87f, 12.f); float e = lum(l.col) * kind_[l.group] * (l.kind == 2 ? l.area / 3.1416f : 1) / (r * r); if (e > .0006f) v.push_back({-e, (int)j}); } sort(v.begin(), v.end()); if (v.size() > 160) v.resize(160); for (auto &q : v) cells[i].push_back(q.second); });

	// 3) calcul fin, face par face
	struct Out { int w = 0, h = 0, f = 0; vector<uint8_t> px; }; vector<Out> out(nf); atomic<long> texels{0}; atomic<int> done{0};
	float moy = 1; if (fort > 0) { double m = 0, n = 0; for (int i = 0; i < ns; i++) if (Y[i] >= 0) { m += log(Y[i] + .004); n++; } moy = exp(m / max(n, 1.)); fprintf(stderr, "mode ambiance %.2f, lumiere moyenne %.3f\n", fort, moy); }
	vector<int> order; for (int i = 0; i < nf; i++) if (faces[i].bake) order.push_back(i); sort(order.begin(), order.end(), [&](int x, int y) { return faces[x].lw * faces[x].lh > faces[y].lw * faces[y].lh; });
	par(order.size(), [&](int oi) {
		int fi = order[oi]; const Face &f = faces[fi]; Out &o = out[fi]; Rng g{hash32(fi * 31 + 7)};
		float unit = 16 * max(len(f.ds), len(f.dt)); int F = unit > 24 ? 8 : unit > 10 ? 4 : unit > 5 ? 2 : 1; // environ 4 unités par point
		int w = (f.lw - 1) * F + 1, h = (f.lh - 1) * F + 1; o.w = w; o.h = h; o.f = F;
		vector<Acc> dir(w * h), ind(w * h); vector<float> lowd(f.lw * f.lh), kbase(f.lw * f.lh);
		V sx = norm(f.ds), tx = norm(f.dt); float step = 16.f / F;
		for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { float s = f.smin + x * step, t = f.tmin + y * step; Acc &D0 = dir[y * w + x]; for (int k = 0; k < 4; k++) { V p = at(f, s + (g.f() - .5f) * step, t + (g.f() - .5f) * step, .3f); direct(p, f.n, max(rays / 8, 1), g, D0); } D0.e = D0.e * .25f; D0.dir = D0.dir * .25f; indirect(at(f, s, t, .5f), f.n, rays, g, nullptr, nullptr, &ind[y * w + x]); }
		// moyenne autour de chaque point d'origine : calculée dans l'espace, pour que deux faces voisines s'accordent
		for (int y = 0; y < f.lh; y++) for (int x = 0; x < f.lw; x++) { V c = at(f, f.smin + 16.f * x, f.tmin + 16.f * y, .5f); Acc A; float O = 0; int n = 0; for (int k = 0; k < 96; k++) { float a0 = (g.f() + g.f() - 1) * 112, b0 = (g.f() + g.f() - 1) * 112; if (k < 8) a0 = b0 = 0; V q = c + sx * a0 + tx * b0, d = q - c; float l = len(d); if (l > .01f && blocked(c, d * (1 / l), l)) continue; float t; V hn; int hf = trace(q, f.n * -1.f, 3, t, hn); if (hf < 0 || !faces[hf].lit) continue; const Face &h = faces[hf]; V hp = q - f.n * t - h.org; O += lum(orig(h, dot(hp, h.S) + h.so, dot(hp, h.T) + h.to)); direct(q, f.n, 3, g, A); indirect(q, f.n, 5, g, nullptr, nullptr, &A); n++; } if (!n) { direct(c, f.n, 48, g, A); indirect(c, f.n, 48, g, nullptr, nullptr, &A); O = lum(orig(f, f.smin + 16.f * x, f.tmin + 16.f * y)); } kbase[y * f.lw + x] = O / max(n, 1); lowd[y * f.lw + x] = (O / max(n, 1) + .0008f) / (lum(A.e) / max(n, 1) + .0008f); }
		for (int pass = 0; pass < 4; pass++) { vector<float> t = lowd; for (int y = 0; y < f.lh; y++) for (int x = 0; x < f.lw; x++) { float m = 0, w = 0; for (int j = -1; j < 2; j++) for (int i = -1; i < 2; i++) if (x + i >= 0 && x + i < f.lw && y + j >= 0 && y + j < f.lh) { m += t[(y + j) * f.lw + x + i]; w++; } lowd[y * f.lw + x] = m / w; } }
		// lissage : fort sur les rebonds, léger sur les ombres
		auto blur = [&](vector<Acc> &v, int st) { static const float K[3] = {.375f, .25f, .0625f}; vector<Acc> t(v.size()); for (int pass = 0; pass < 2; pass++) { for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) { Acc r; for (int k = -2; k <= 2; k++) { int X = pass ? x : min(max(x + k * st, 0), w - 1), Y0 = pass ? min(max(y + k * st, 0), h - 1) : y; const Acc &q = v[Y0 * w + X]; r.e = r.e + q.e * K[abs(k)]; r.dir = r.dir + q.dir * K[abs(k)]; } t[y * w + x] = r; } v.swap(t); } };
		if (F > 2) blur(dir, 1); blur(ind, 1); if (F > 1) blur(ind, 2); if (F > 2) blur(ind, 4); if (F > 4) blur(ind, 8);
		o.px.resize(w * h * 4);
		for (int y = 0; y < h; y++) for (int x = 0; x < w; x++)
		{
			const Acc &d = dir[y * w + x], &i = ind[y * w + x]; float e = lum(d.e) * (1 + .2f * fort) + lum(i.e) * (1 - .45f * fort), u = x / (float)F, v = y / (float)F; int X = min((int)u, max(f.lw - 2, 0)), Y0 = min((int)v, max(f.lh - 2, 0)); float a0 = u - X, b0 = v - Y0, L = 0, base = 0;
			for (int j = 0; j < 2; j++) for (int k = 0; k < 2; k++) { int q = min(Y0 + j, f.lh - 1) * f.lw + min(X + k, f.lw - 1); float z = (k ? a0 : 1 - a0) * (j ? b0 : 1 - b0); L += lowd[q] * z; base += kbase[q] * z; }
			if (fort > 0) L *= min(max(powf((base + .004f) / (moy * 1.3f), .35f * fort), .55f), 1.05f); // les salles claires et sombres s'écartent
			V o0 = orig(f, f.smin + x * step, f.tmin + y * step); float push = powf(min(max(e * L / (lum(o0) * .5f + base * .5f + .002f), .3f - .15f * fort), 2.5f), .4f + .5f * fort); if (fort > 0 && push > 1) push = powf(push, .45f); // l'ombre se creuse, le clair ne brûle pas // contraste local un peu creusé
			float r = sqrtf((e * L * push + .0012f) / (lum(o0) + .0012f)); r = min(max(r, .1f), 2.9f); if (fort > 0) r = max(r, max(.4f, sqrtf(min(lum(o0), .014f) / max(lum(o0), 1e-5f)))); { float hot = min(max((lum(o0) - .3f) / .5f, 0.f), 1.f); r += (max(r, .85f) - r) * hot; } { float spot = min(max(lum(o0) / (base + .004f) - 1.25f, 0.f), 1.f); r += (max(r, .97f) - r) * spot; } /* tache de lumière voulue par l'auteur de la carte : jamais aplatie */ /* au ras d'une lampe très forte : on garde le halo d'origine */ V D0 = d.dir + i.dir; float m = max(e, 1e-6f); D0 = D0 * (1 / m); // direction moyenne ; sa longueur dit si la lumière vient d'un seul côté
			uint8_t *q = &o.px[(y * w + x) * 4]; auto enc = [](float z) { return (uint8_t)min(max(z * 127.5f + 127.5f, 0.f), 255.f); }; q[0] = (uint8_t)min(sqrtf(r / 3) * 255 + g.f(), 255.f); q[1] = enc(dot(D0, sx)); q[2] = enc(dot(D0, tx)); q[3] = enc(dot(D0, f.n));
		}
		texels += w * h; if (++done % 4000 == 0) fprintf(stderr, " %d/%zu faces\n", done.load(), order.size());
	});
	// 3b) raccord : un mur découpé en plusieurs faces ne doit pas montrer ses coutures. Près d'un bord commun, on mélange
	// la lumière (pas le rapport : la lumière d'origine peut sauter d'une face à l'autre) et sa direction ; à parts égales sur le bord.
	{
		const float R = 44; auto pdist = [](const Face &f, V p) { bool in = true; float best = 1e9f, side = 0; size_t n = f.poly.size(); for (size_t i = 0; i < n; i++) { V a = f.poly[i], e = f.poly[(i + 1) % n] - a; float l2 = dot(e, e); if (l2 < 1e-4f) continue; float c = dot(cross(e, p - a), f.n) / sqrtf(l2); if (fabsf(c) > .01f) { if (side == 0) side = c; else if (side * c < 0) in = false; } float t = min(max(dot(p - a, e) / l2, 0.f), 1.f); best = min(best, len(p - a - e * t)); } return in ? fabsf(dot(p - f.poly[0], f.n)) : best; };
		// voisines : elles se touchent, et sont dans le même plan ou légèrement pliées (moins de 50 degrés)
		vector<vector<int>> near_(nf); vector<pair<V, V>> bb(nf); map<array<int, 3>, vector<int>> grid; const float C = 128; auto cell = [&](float z) { return (int)floorf(z / C); };
		for (int fi : order) { V a{1e9f, 1e9f, 1e9f}, b{-1e9f, -1e9f, -1e9f}; for (V q : faces[fi].poly) { a = {min(a.x, q.x), min(a.y, q.y), min(a.z, q.z)}; b = {max(b.x, q.x), max(b.y, q.y), max(b.z, q.z)}; } bb[fi] = {a, b}; for (int x = cell(a.x - 1); x <= cell(b.x + 1); x++) for (int y = cell(a.y - 1); y <= cell(b.y + 1); y++) for (int z = cell(a.z - 1); z <= cell(b.z + 1); z++) grid[{x, y, z}].push_back(fi); }
		par(order.size(), [&](int oi) { int fi = order[oi]; const Face &f = faces[fi]; vector<int> v; V lo_ = bb[fi].first, hi_ = bb[fi].second; for (int x = cell(lo_.x); x <= cell(hi_.x); x++) for (int y = cell(lo_.y); y <= cell(hi_.y); y++) for (int z = cell(lo_.z); z <= cell(hi_.z); z++) { auto it = grid.find({x, y, z}); if (it != grid.end()) v.insert(v.end(), it->second.begin(), it->second.end()); } sort(v.begin(), v.end()); v.erase(unique(v.begin(), v.end()), v.end());
			for (int gi : v) { const Face &h = faces[gi]; if (gi == fi || h.model != f.model || dot(h.n, f.n) < .64f) continue; V a = lo_ - bb[gi].second, b = bb[gi].first - hi_; if (max(max(a.x, a.y), max(a.z, max(b.x, max(b.y, b.z)))) > 1) continue; int touch = 0; auto test = [&](const Face &m, const Face &n) { size_t c = m.poly.size(); for (size_t i = 0; i < c; i++) for (int k = 0; k < 4; k++) if (pdist(n, m.poly[i] + (m.poly[(i + 1) % c] - m.poly[i]) * (k * .25f)) < 1) touch++; }; test(f, h); test(h, f); if (touch > 2) near_[fi].push_back(gi); } });
		struct Val { float e; V d; }; auto val = [&](int fi, int x, int y) { const Face &f = faces[fi]; const Out &o = out[fi]; const uint8_t *q = &o.px[(y * o.w + x) * 4]; float st = 16.f / o.f, r = q[0] / 255.f; r = r * r * 3; auto dec = [](uint8_t z) { return (z - 127.5f) / 127.5f; }; return Val{r * r * (lum(orig(f, f.smin + x * st, f.tmin + y * st)) + .0012f), norm(f.ds) * dec(q[1]) + norm(f.dt) * dec(q[2]) + f.n * dec(q[3])}; };
		vector<vector<uint8_t>> neuf(nf); par(order.size(), [&](int oi) { int fi = order[oi]; if (near_[fi].empty()) return; const Face &f = faces[fi]; const Out &o = out[fi]; auto &z = neuf[fi]; z = o.px; float st = 16.f / o.f; V sx = norm(f.ds), tx = norm(f.dt); Rng g{hash32(fi * 17 + 3)};
			for (int y = 0; y < o.h; y++) for (int x = 0; x < o.w; x++) { V p = at(f, f.smin + x * st, f.tmin + y * st, 0); float ws = 0, e = 0; V d{0, 0, 0}; bool any = false;
				for (int gi : near_[fi]) { const Face &h = faces[gi]; float dg = pdist(h, p); if (dg >= R) continue; float w = 1 - dg / R; w *= w; const Out &q = out[gi]; float u = (dot(p - h.org, h.S) + h.so - h.smin) * q.f / 16, v = (dot(p - h.org, h.T) + h.to - h.tmin) * q.f / 16; u = min(max(u, 0.f), q.w - 1.f); v = min(max(v, 0.f), q.h - 1.f); int X = (int)u, Y = (int)v; float a0 = u - X, b0 = v - Y; for (int j = 0; j < 2; j++) for (int k = 0; k < 2; k++) { float m = (k ? a0 : 1 - a0) * (j ? b0 : 1 - b0) * w; if (m <= 0) continue; Val c = val(gi, min(X + k, q.w - 1), min(Y + j, q.h - 1)); e += c.e * m; d = d + c.d * m; ws += m; } any = true; }
				if (!any) continue; float w = max(1 - pdist(f, p) / R, 0.f); w = w * w + 1e-4f; Val c = val(fi, x, y); e = (e + c.e * w) / (ws + w); d = (d + c.d * w) * (1 / (ws + w)); float r = sqrtf(e / (lum(orig(f, f.smin + x * st, f.tmin + y * st)) + .0012f)); r = min(max(r, .1f), 2.9f);
				uint8_t *q = &z[(y * o.w + x) * 4]; auto enc = [](float z) { return (uint8_t)min(max(z * 127.5f + 127.5f, 0.f), 255.f); }; q[0] = (uint8_t)min(sqrtf(r / 3) * 255 + g.f(), 255.f); q[1] = enc(dot(d, sx)); q[2] = enc(dot(d, tx)); q[3] = enc(dot(d, f.n)); } });
		long n = 0; for (int fi : order) if (!neuf[fi].empty()) { out[fi].px.swap(neuf[fi]); n++; } fprintf(stderr, "%ld morceaux raccordes\n", n);
	}
	// 4) rangement dans des pages de 2048, marge de 2 points
	const int P = 2048, G = 2; struct Rec { int16_t page, x, y, f; }; vector<Rec> rec(nf, Rec{-1, 0, 0, 0}); sort(order.begin(), order.end(), [&](int x, int y) { return out[x].h != out[y].h ? out[x].h > out[y].h : x < y; });
	vector<vector<uint8_t>> pages; int cx = P, cy = P, row = 0;
	for (int fi : order) { Out &o = out[fi]; int w = o.w + 2 * G, h = o.h + 2 * G; if (w > P || h > P) continue; if (cx + w > P) { cx = 0; cy += row; row = h; } if (pages.empty() || cy + h > P) { pages.push_back(vector<uint8_t>((size_t)P * P * 4, 128)); cx = cy = 0; row = h; } rec[fi] = {(int16_t)(pages.size() - 1), (int16_t)(cx + G), (int16_t)(cy + G), (int16_t)o.f}; for (int y = 0; y < h; y++) for (int x = 0; x < w; x++) memcpy(&pages.back()[((size_t)(cy + y) * P + cx + x) * 4], &o.px[(min(max(y - G, 0), o.h - 1) * o.w + min(max(x - G, 0), o.w - 1)) * 4], 4); cx += w; }
	int rows = min(P, (cy + row + 63) / 64 * 64); FILE *fo = fopen(argv[2], "wb"); if (!fo) return 1; uint32_t ck = 2166136261u; for (size_t i = lump(8); i < (size_t)lump(8) + lumplen(8); i++) ck = (ck ^ B[i]) * 16777619u;
	int32_t H[6] = {0x3252534e, (int32_t)ck, nf, (int32_t)pages.size(), P, rows}; fwrite(H, 4, 6, fo); fwrite(rec.data(), 8, nf, fo); for (size_t i = 0; i < pages.size(); i++) fwrite(pages[i].data(), 1, (size_t)P * 4 * (i + 1 == pages.size() ? rows : P), fo); fclose(fo);
	probes(argv[2], lo, hi, rays);
	double s = 0, n = 0; for (int fi : order) for (size_t i = 0; i < out[fi].px.size(); i += 4) { double z = out[fi].px[i] / 255.; s += z * z * 3; n++; } fprintf(stderr, "%ld points, %zu pages, rapport moyen %.3f\n", texels.load(), pages.size(), s / n);
}
