// FE4 3D map view ("HD-2D"). See map3d.h.
//
// Each frame, from what the game itself has in memory:
//  - the map layout ($7F:2400, 64 x 64 cells), its 16x16 tile definitions ($7F:0000) and per-tile terrain
//    ($7F:2000), drawn with the tile pictures and palettes in video memory -> the ground texture;
//  - terrain -> heights: every band of Cliff cells is a step up going north (FE4 draws cliff faces on the
//    south side of high ground; its other sides are gentle slopes), mountains and peaks are raised, water
//    lowered; solved as a smooth field;
//  - trees, castles, villages and houses cut out of the ground picture and stood upright;
//  - units: the map unit sprites in OAM (16x16, priority 2, an army palette), stood upright where they are;
//  - the camera follows the game's own scroll (BG1).
// The PPU draws each line a second time without BG1 (and without BG3 when it shows the move/attack range,
// which is drawn on the 3D ground instead) and without the unit sprites: that picture (windows, menus,
// cursor hand) goes over the 3D view.
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include "map3d.h"
#include "ppu.h"

#define MAP_TILEDEFS  0x10000  // $7F:0000: 8 bytes per 16x16 map tile: TL, BL, TR, BR tilemap words
#define MAP_TERRAIN   0x12000  // $7F:2000: terrain number per 16x16 map tile (1024)
#define MAP_GRID      0x12400  // $7F:2400: 16-bit map tile numbers, 64 per row
#define MAP_MASK      0x0596   // $7E:0596: AND mask for map cells ($3FF)
#define CAM_LIMITS    0x0740   // $7E:0740: camera min x, max x, min y, max y (pixels)
#define RANGE_GRID    0x179EE  // $7E:79EE + y*64 + x: 0 = none, $80 = attack border, else reachable

enum { T_PEAK = 0, T_THICKET = 1, T_CLIFF = 2, T_PLAIN = 3, T_FOREST = 4, T_SEA = 5, T_RIVER = 6, T_MOUNTAIN = 7,
       T_CASTLE = 9, T_GATE = 10, T_CGATE = 12, T_WALLS = 13, T_BRIDGE = 15, T_HOUSES = 18, T_VILLAGE = 22,
       T_TOWER = 24, T_ROAD = 25 };

#define SHR 8              // shadow/light samples per cell side
#define MAXB 1024          // static billboards
#define MAXU 128           // unit sprites

typedef struct { float x, y, z; } V3;
typedef struct { int kind; float x, z, w, h; int ax, ay, aw, ah; float light; } Board; // kind 0 tree, 1 building
typedef struct { float x, z; int ax, ay, aw, ah; } Unit;

typedef struct { float sx, sy, iz, u, v; } SV;  // screen x, y, 1/z, u/z, v/z
typedef struct Tri { SV a, b, c; int mode, tw, y0, y1; const uint32_t* tex; float light, zk; } Tri;  // zk: depth test as if 1/zk times as far

struct Map3D {
  Snes* snes;
  int enabled;
  Map3DOptions opt;
  uint32_t ovl[256 * 224];
  // per frame snapshot (line 1)
  int isMap, rangeOn;
  int scrollX, scrollY;
  uint16_t oam[256]; uint8_t highOam[32]; uint8_t objSize; uint16_t objAdr1, objAdr2;
  // scene
  uint32_t geoSig, texSig; int texAge;
  int bx0, by0, bx1, by1;        // cells shown: [bx0, bx1) x [by0, by1)
  uint8_t terr[64 * 64];
  float cellH[64 * 64];
  float vh[65 * 65];             // vertex heights
  uint8_t cellRemap[64 * 64];    // 1: ground picture replaced with plain grass (tree / building stood up)
  uint32_t* tex;                 // ground picture, lit: 1024 x 1024 (16 px per cell); alpha = 1 for water
  uint32_t* raw;                 // ground picture, unlit
  uint8_t* light;                // (64*SHR)^2 light, 0-255 = 0-2x
  uint16_t plainTile;            // metatile used under stood-up things
  uint32_t plainPix[256];
  Board boards[MAXB]; int nb;
  uint32_t* atlas; int atlasW, atlasH;
  Unit units[MAXU]; int nu;
  int curOn; float curX, curZ, curW, curH;  // map cursor on the ground (cells), its picture at unitPix (0, 96)
  short bldBoard[64 * 64];      // cells under a building's stood-up picture: its board + 1 (units there are drawn in front of it)
  uint32_t* unitPix; int unitPixW, unitPixH, unitPixX, unitPixY, unitRowH;
  // render buffers
  int w, h;
  uint32_t* col; float* iz; uint32_t* tmp; uint32_t* half; uint32_t* quarter; uint32_t* bloom; uint8_t* vign; uint32_t* qUp; uint32_t* bUp; int* ocol; int ocolW, ocolH;
  // camera
  V3 cam, R, U, F; float focal; float focusZ;
  double time;
  // the frame's triangles, drawn afterwards in bands of rows (in parallel when the host gives a way)
  struct Tri* tris; int ntris, capTris;
  Map3DParallel par; void* parUser; int parParts;
  uint32_t* outBuf; int stage;
  float zk;          // for triangles added now: see Tri.zk
  float lastSolid;   // cut_out: the largest piece's share of what was kept
  float dofK, bloomK;
};

static uint16_t rd16(const uint8_t* ram, uint32_t a) { return ram[a] | (ram[a + 1] << 8); }
static uint32_t fnv(uint32_t h, const void* p, size_t n) { const uint8_t* b = p; for(size_t i = 0; i < n; i++) h = (h ^ b[i]) * 16777619u; return h; }
static float clampf(float v, float a, float b) { return v < a ? a : v > b ? b : v; }

// ------------------------------------------------------------------ snapshot at line 1
static void frame_cb(Ppu* p, void* ctx) {
  Map3D* m = ctx;
  const BgLayer* b1 = &p->bgLayer[0]; const BgLayer* b3 = &p->bgLayer[2];
  m->isMap = p->mode == 1 && b1->tilemapAdr == 0x5000 && b1->tileAdr == 0x0000 && !b1->tilemapWider && !b1->tilemapHigher &&
             p->layer[0].mainScreenEnabled && !p->forcedBlank;
  m->rangeOn = m->isMap && b3->tilemapAdr == 0x5800 && b3->hScroll == b1->hScroll && b3->vScroll == b1->vScroll;
  m->scrollX = b1->hScroll; m->scrollY = (b1->vScroll + 1) & 0x3ff;
  memcpy(m->oam, p->oam, sizeof m->oam); memcpy(m->highOam, p->highOam, sizeof m->highOam);
  m->objSize = p->objSize; m->objAdr1 = p->objTileAdr1; m->objAdr2 = p->objTileAdr2;
  p->ovlHideBg = m->isMap ? (1 | (m->rangeOn ? 4 : 0)) : 0;
  for(int i = 0; i < 128; i++) {
    uint16_t a = p->oam[i * 2 + 1];
    int big = (p->highOam[i >> 2] >> ((i & 3) * 2 + 1)) & 1;
    int prio = (a >> 12) & 3, pal = (a >> 9) & 7;
    int t = a & 0x1ff;
    // map units (16x16, priority 2), and the map cursor (8x8 corners, palette 0, tiles 0/1/16/17): drawn in 3D
    p->ovlHideObj[i] = m->isMap && ((big && prio == 2 && pal >= 1) || (!big && pal == 0 && (t == 0 || t == 1 || t == 16 || t == 17)));
  }
}

Map3D* map3d_create(void) {
  Map3D* m = calloc(1, sizeof *m);
  m->opt = (Map3DOptions){ 50, 100, 60, 50, 1 };
  m->tex = calloc(1024 * 1024, 4); m->raw = calloc(1024 * 1024, 4);
  m->light = calloc(64 * SHR * 64 * SHR, 1);
  m->atlasW = 1024; m->atlasH = 512; m->atlas = calloc(m->atlasW * m->atlasH, 4);
  m->unitPixW = 2048; m->unitPixH = 128; m->unitPix = calloc(m->unitPixW * m->unitPixH, 4);
  m->geoSig = 1;
  return m;
}
void map3d_free(Map3D* m) {
  if(!m) return;
  free(m->tex); free(m->raw); free(m->light); free(m->atlas); free(m->unitPix);
  free(m->col); free(m->iz); free(m->tmp); free(m->half); free(m->quarter); free(m->bloom); free(m->vign); free(m->qUp); free(m->bUp); free(m->ocol); free(m->tris);
  free(m);
}
void map3d_attach(Map3D* m, Snes* snes) {
  m->snes = snes;
  snes->ppu->ovlBuf = m->ovl; snes->ppu->ovlFrame = frame_cb; snes->ppu->ovlCtx = m;
  snes->ppu->ovlActive = m->enabled;
}
void map3d_setEnabled(Map3D* m, int on) { m->enabled = on; if(m->snes) m->snes->ppu->ovlActive = on; }
void map3d_setOptions(Map3D* m, const Map3DOptions* o) {
  if(o->lighting != m->opt.lighting) m->geoSig ^= 0x5a5a; // re-bake
  m->opt = *o;
}
void map3d_getOptions(const Map3D* m, Map3DOptions* o) { *o = m->opt; }
void map3d_setParallel(Map3D* m, Map3DParallel run, void* user, int parts) { m->par = run; m->parUser = user; m->parParts = parts; }

// ------------------------------------------------------------------ the game's pictures
static uint32_t cg_rgb(const Ppu* p, int i) {
  uint16_t c = p->cgram[i & 0xff];
  int r = c & 31, g = (c >> 5) & 31, b = (c >> 10) & 31;
  return 0xff000000u | ((r << 3 | r >> 2) << 16) | ((g << 3 | g >> 2) << 8) | (b << 3 | b >> 2);
}
// one 8x8 4bpp tile (BG: tilemap word; base = char base) into dst (stride in pixels); colour 0 -> 0 if keep0==0
static void draw_tile(const Ppu* p, uint16_t base, int tile, int pal, int hf, int vf, uint32_t* dst, int stride, int transparent0) {
  for(int y = 0; y < 8; y++) {
    int ry = vf ? 7 - y : y;
    uint16_t p0 = p->vram[(base + tile * 16 + ry) & 0x7fff], p1 = p->vram[(base + tile * 16 + 8 + ry) & 0x7fff];
    for(int x = 0; x < 8; x++) {
      int b = hf ? x : 7 - x;
      int c = ((p0 >> b) & 1) | (((p0 >> (8 + b)) & 1) << 1) | (((p1 >> b) & 1) << 2) | (((p1 >> (8 + b)) & 1) << 3);
      if(c == 0 && transparent0) { dst[y * stride + x] = 0; continue; }
      dst[y * stride + x] = cg_rgb(p, pal * 16 + c);
    }
  }
}
static void draw_metatile(const Ppu* p, const uint8_t* ram, int idx, uint32_t* dst, int stride) {
  for(int q = 0; q < 4; q++) {
    uint16_t w = rd16(ram, MAP_TILEDEFS + idx * 8 + q * 2);
    int qx = (q >> 1) * 8, qy = (q & 1) * 8;    // TL, BL, TR, BR
    draw_tile(p, 0x0000, w & 0x3ff, (w >> 10) & 7, (w >> 14) & 1, (w >> 15) & 1, dst + qy * stride + qx, stride, 0);
  }
}

// ------------------------------------------------------------------ scene: heights
static int is_water(int t) { return t == T_SEA || t == T_RIVER; }
static int is_building(int t) { return t == T_CASTLE || t == T_GATE || t == T_CGATE || t == T_WALLS || t == T_HOUSES || t == T_VILLAGE || t == T_TOWER; }

static void solve_heights(Map3D* m) {
  // Gauss-Seidel on: neighbours equal (weight 1), across a cliff band north = south + step (weight 6),
  // water held at -0.35 (weight 3), everything gently held at 0 (0.02)
  static float h[64 * 64];
  const float STEP = 0.9f;
  memset(h, 0, sizeof h);
  // cliff bands: for each column, pairs (north cell, south cell)
  static int up[64 * 64], dn[64 * 64];   // partner across a band: up[i] = cell north of the band i sits south of
  for(int i = 0; i < 64 * 64; i++) up[i] = dn[i] = -1;
  for(int x = m->bx0; x < m->bx1; x++) {
    int y = m->by0;
    while(y < m->by1) {
      if(m->terr[y * 64 + x] == T_CLIFF) {
        int y1 = y; while(y1 < m->by1 && m->terr[y1 * 64 + x] == T_CLIFF) y1++;
        if(y > m->by0 && y1 < m->by1) { int n = (y - 1) * 64 + x, s = y1 * 64 + x; dn[n] = s; up[s] = n; }
        y = y1;
      } else y++;
    }
  }
  for(int it = 0; it < 400; it++) {
    for(int y = m->by0; y < m->by1; y++) for(int x = m->bx0; x < m->bx1; x++) {
      int i = y * 64 + x; int t = m->terr[i];
      if(t == T_CLIFF) continue;
      float sw = 0.02f, sv = 0;
      static const int dx[4] = {1, -1, 0, 0}, dy[4] = {0, 0, 1, -1};
      for(int k = 0; k < 4; k++) {
        int nx = x + dx[k], ny = y + dy[k];
        if(nx < m->bx0 || nx >= m->bx1 || ny < m->by0 || ny >= m->by1) continue;
        int j = ny * 64 + nx; if(m->terr[j] == T_CLIFF) continue;
        sw += 1; sv += h[j];
      }
      if(dn[i] >= 0) { sw += 6; sv += 6 * (h[dn[i]] + STEP); }
      if(up[i] >= 0) { sw += 6; sv += 6 * (h[up[i]] - STEP); }
      if(is_water(t)) { sw += 3; sv += 3 * -0.35f; }
      h[i] = sv / sw;
    }
  }
  // centre on the typical ground and keep it in range; bumps for mountains
  float lo = 1e9f, hi = -1e9f;
  for(int y = m->by0; y < m->by1; y++) for(int x = m->bx0; x < m->bx1; x++) { float v = h[y * 64 + x]; if(v < lo) lo = v; if(v > hi) hi = v; }
  static int hist[256]; memset(hist, 0, sizeof hist); int n = 0;
  for(int y = m->by0; y < m->by1; y++) for(int x = m->bx0; x < m->bx1; x++) if(m->terr[y * 64 + x] != T_CLIFF) {
    int b = (int)((h[y * 64 + x] - lo) / (hi - lo + 1e-6f) * 255); hist[b]++; n++; }
  float med = lo; for(int b = 0, c = 0; b < 256; b++) { c += hist[b]; if(c * 2 >= n) { med = lo + (hi - lo) * b / 255.0f; break; } }
  for(int y = m->by0; y < m->by1; y++) for(int x = m->bx0; x < m->bx1; x++) {
    int i = y * 64 + x, t = m->terr[i];
    float v = clampf(h[i] - med, -0.6f, 2.4f);
    if(t == T_MOUNTAIN) v += 0.7f; else if(t == T_PEAK) v += 1.4f; else if(t == T_THICKET) v += 0.12f; else if(t == T_FOREST) v += 0.04f;
    m->cellH[i] = v;
  }
  // vertex heights: mean of the non-cliff cells around each corner (mountains pull up), cliffs become slopes
  static float tmp[65 * 65]; static uint8_t ok[65 * 65];
  for(int j = m->by0; j <= m->by1; j++) for(int i = m->bx0; i <= m->bx1; i++) {
    float s = 0, mx = -9; int c = 0, mount = 0;
    for(int yy = j - 1; yy <= j; yy++) for(int xx = i - 1; xx <= i; xx++) {
      if(xx < m->bx0 || xx >= m->bx1 || yy < m->by0 || yy >= m->by1) continue;
      int k = yy * 64 + xx; if(m->terr[k] == T_CLIFF) continue;
      s += m->cellH[k]; c++; if(m->cellH[k] > mx) mx = m->cellH[k];
      if(m->terr[k] == T_MOUNTAIN || m->terr[k] == T_PEAK) mount = 1;
    }
    ok[j * 65 + i] = c > 0;
    tmp[j * 65 + i] = c ? (mount ? (mx + s / c) / 2 : s / c) : 0;
  }
  for(int pass = 0; pass < 24; pass++) {
    int any = 0;
    for(int j = m->by0; j <= m->by1; j++) for(int i = m->bx0; i <= m->bx1; i++) if(!ok[j * 65 + i]) {
      float s = 0; int c = 0;
      if(i > m->bx0 && ok[j * 65 + i - 1] == 1) { s += tmp[j * 65 + i - 1]; c++; }
      if(i < m->bx1 && ok[j * 65 + i + 1] == 1) { s += tmp[j * 65 + i + 1]; c++; }
      if(j > m->by0 && ok[(j - 1) * 65 + i] == 1) { s += tmp[(j - 1) * 65 + i]; c++; }
      if(j < m->by1 && ok[(j + 1) * 65 + i] == 1) { s += tmp[(j + 1) * 65 + i]; c++; }
      if(c) { tmp[j * 65 + i] = s / c; ok[j * 65 + i] = 2; any = 1; }
    }
    for(int k = 0; k < 65 * 65; k++) if(ok[k] == 2) ok[k] = 1;
    if(!any) break;
  }
  memcpy(m->vh, tmp, sizeof tmp);
}

static float height_at(const Map3D* m, float x, float z) {
  x = clampf(x, m->bx0, m->bx1 - 0.001f); z = clampf(z, m->by0, m->by1 - 0.001f);
  int i = (int)x, j = (int)z; float fx = x - i, fz = z - j;
  const float* v = m->vh;
  return (v[j * 65 + i] * (1 - fx) + v[j * 65 + i + 1] * fx) * (1 - fz) + (v[(j + 1) * 65 + i] * (1 - fx) + v[(j + 1) * 65 + i + 1] * fx) * fz;
}

// ------------------------------------------------------------------ scene: stood-up pictures
static int keycols_n; static uint32_t keycols[64];
static int near_key(uint32_t c) {
  int r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  for(int i = 0; i < keycols_n; i++) {
    int dr = r - (int)((keycols[i] >> 16) & 255), dg = g - (int)((keycols[i] >> 8) & 255), db = b - (int)(keycols[i] & 255);
    if(dr * dr + dg * dg + db * db < 380) return 1;
  }
  return 0;
}
// cut a w x h pixel block of the unlit ground picture at (px, py) into the atlas, grass around it keyed out
// (only grass-coloured pixels connected to the block's edge go, so the inside keeps its light colours);
// returns the opaque share
static float cut_out(Map3D* m, int px, int py, int w, int h, int* ax, int* ay, int* cx, int* cy, int* rowh) {
  if(*cx + w + 1 > m->atlasW) { *cx = 0; *cy += *rowh + 1; *rowh = 0; }
  if(*cy + h > m->atlasH || w > 256 || h > 256) return -1;
  static uint8_t key[256 * 256]; static int stack[256 * 256 * 2];
  memset(key, 0, w * h);
  int sp = 0;
  for(int y = 0; y < h; y++) for(int x = 0; x < w; x++) if(x == 0 || y == 0 || x == w - 1 || y == h - 1) {
    if(near_key(m->raw[(py + y) * 1024 + px + x]) && !key[y * w + x]) { key[y * w + x] = 1; stack[sp++] = x; stack[sp++] = y; }
  }
  while(sp) {
    int y = stack[--sp], x = stack[--sp];
    static const int dx[4] = {1, -1, 0, 0}, dy[4] = {0, 0, 1, -1};
    for(int k = 0; k < 4; k++) {
      int nx = x + dx[k], ny = y + dy[k];
      if(nx < 0 || ny < 0 || nx >= w || ny >= h || key[ny * w + nx]) continue;
      if(near_key(m->raw[(py + ny) * 1024 + px + nx])) { key[ny * w + nx] = 1; stack[sp++] = nx; stack[sp++] = ny; }
    }
  }
  // what is left, in connected pieces: specks of under 4 pixels go too, and the largest piece's share is noted
  // (a cut that falls apart into pieces is a poor stand-up picture)
  static int comp[256 * 256]; memset(comp, 0, w * h * sizeof(int));
  int ncomp = 0, largest = 0, total = 0;
  for(int i = 0; i < w * h; i++) if(!key[i] && !comp[i]) {
    int size = 0; ++ncomp; sp = 0; comp[i] = ncomp; stack[sp++] = i;
    static int members[256 * 256]; int nm = 0;
    while(sp) {
      int k = stack[--sp], x = k % w, y = k / w; members[nm++] = k; size++;
      static const int dx[4] = {1, -1, 0, 0}, dy[4] = {0, 0, 1, -1};
      for(int d = 0; d < 4; d++) {
        int nx = x + dx[d], ny = y + dy[d]; if(nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        int j = ny * w + nx; if(key[j] || comp[j]) continue; comp[j] = ncomp; stack[sp++] = j;
      }
    }
    if(size < 4) { for(int q = 0; q < nm; q++) key[members[q]] = 1; continue; }
    total += size; if(size > largest) largest = size;
  }
  m->lastSolid = total ? (float)largest / total : 0;
  int opaque = 0;
  for(int y = 0; y < h; y++) for(int x = 0; x < w; x++) {
    uint32_t c = key[y * w + x] ? 0 : (m->raw[(py + y) * 1024 + px + x] | 0xff000000u);
    m->atlas[(*cy + y) * m->atlasW + *cx + x] = c; opaque += !key[y * w + x];
  }
  *ax = *cx; *ay = *cy; *cx += w + 1; if(h > *rowh) *rowh = h;
  return (float)opaque / (w * h);
}

static void build_boards(Map3D* m, const Ppu* p, const uint8_t* ram, uint16_t mask) {
  // grass and road colours to key out: the most common plain and road map tiles
  int cnt[1024]; memset(cnt, 0, sizeof cnt); int rcnt[1024]; memset(rcnt, 0, sizeof rcnt);
  for(int y = m->by0; y < m->by1; y++) for(int x = m->bx0; x < m->bx1; x++) {
    int idx = rd16(ram, MAP_GRID + y * 128 + x * 2) & mask; int t = m->terr[y * 64 + x];
    if(t == T_PLAIN) cnt[idx]++; else if(t == T_ROAD) rcnt[idx]++;
  }
  keycols_n = 0;
  int best = -1;
  for(int pass = 0; pass < 4; pass++) {
    int* c = pass < 3 ? cnt : rcnt; int k = -1;
    for(int i = 0; i < 1024; i++) if(c[i] > 0 && (k < 0 || c[i] > c[k])) k = i;
    if(k < 0) continue;
    if(pass == 0) best = k;
    c[k] = 0;
    uint32_t px[256]; draw_metatile(p, ram, k, px, 16);
    for(int i = 0; i < 256 && keycols_n < 64; i++) {
      int dup = 0; for(int j = 0; j < keycols_n; j++) if(keycols[j] == (px[i] & 0xffffff)) dup = 1;
      if(!dup) keycols[keycols_n++] = px[i] & 0xffffff;
    }
  }
  m->plainTile = best < 0 ? 0 : best;
  m->nb = 0; memset(m->cellRemap, 0, sizeof m->cellRemap); memset(m->bldBoard, 0, sizeof m->bldBoard);
  int cx = 0, cy = 0, rowh = 0;
  static uint8_t seen[64 * 64]; memset(seen, 0, sizeof seen);
  // buildings: connected groups
  for(int y = m->by0; y < m->by1; y++) for(int x = m->bx0; x < m->bx1; x++) {
    if(seen[y * 64 + x] || !is_building(m->terr[y * 64 + x])) continue;
    int st[4096], sp = 0, x0 = x, x1 = x, y0 = y, y1 = y, cells[1024], nc = 0;
    st[sp++] = y * 64 + x; seen[y * 64 + x] = 1;
    while(sp) {
      int k = st[--sp], kx = k & 63, ky = k >> 6;
      if(nc < 1024) cells[nc++] = k;
      if(kx < x0) x0 = kx; if(kx > x1) x1 = kx; if(ky < y0) y0 = ky; if(ky > y1) y1 = ky;
      for(int dy = -1; dy <= 1; dy++) for(int dx = -1; dx <= 1; dx++) {
        int nx = kx + dx, ny = ky + dy;
        if(nx < m->bx0 || nx >= m->bx1 || ny < m->by0 || ny >= m->by1) continue;
        int j = ny * 64 + nx; if(seen[j] || !is_building(m->terr[j])) continue;
        seen[j] = 1; if(sp < 4096) st[sp++] = j;
      }
    }
    if(m->nb >= MAXB) continue;
    Board* b = &m->boards[m->nb];
    float a = cut_out(m, x0 * 16, y0 * 16, (x1 - x0 + 1) * 16, (y1 - y0 + 1) * 16, &b->ax, &b->ay, &cx, &cy, &rowh);
    if(a < 0.05f) continue;
    b->kind = 1; b->aw = (x1 - x0 + 1) * 16; b->ah = (y1 - y0 + 1) * 16;
    b->x = (x0 + x1 + 1) * 0.5f; b->z = y1 + 1 - 0.15f; b->w = (x1 - x0 + 1) * 1.04f; b->h = b->ah / 16.0f * 1.04f;
    for(int i = 0; i < nc; i++) m->cellRemap[cells[i]] = 1;
    // every cell the picture covers (a castle's roof tiles may not count as castle terrain): units there stand in front
    for(int yy = y0; yy <= y1; yy++) for(int xx = x0; xx <= x1; xx++) m->bldBoard[yy * 64 + xx] = (short)(m->nb + 1);
    m->nb++;
  }
  // trees: one per forest / thicket cell (the same map tile cuts the same way: reuse it)
  static int cutOf[1024]; for(int i = 0; i < 1024; i++) cutOf[i] = -2;
  static int cutAx[1024], cutAy[1024];
  for(int y = m->by0; y < m->by1; y++) for(int x = m->bx0; x < m->bx1; x++) {
    int t = m->terr[y * 64 + x]; if(t != T_FOREST && t != T_THICKET) continue;
    int idx = rd16(ram, MAP_GRID + y * 128 + x * 2) & mask;
    if(cutOf[idx] == -2) {
      int ax, ay; float a = cut_out(m, x * 16, y * 16, 16, 16, &ax, &ay, &cx, &cy, &rowh);
      cutOf[idx] = (a > 0.28f && a < 0.86f && m->lastSolid > 0.9f) ? 1 : -1; cutAx[idx] = ax; cutAy[idx] = ay;
    }
    if(cutOf[idx] < 0 || m->nb >= MAXB) continue;
    Board* b = &m->boards[m->nb++];
    float s = 1.15f + 0.3f * (((x * 7 + y * 13) * 2654435761u >> 24) & 255) / 255.0f;
    b->kind = 0; b->ax = cutAx[idx]; b->ay = cutAy[idx]; b->aw = 16; b->ah = 16;
    b->x = x + 0.5f + (((x * 3 + y * 5) & 7) - 3.5f) * 0.025f; b->z = y + 0.78f; b->w = s; b->h = s;
    m->cellRemap[y * 64 + x] = 1;
  }
}

// ------------------------------------------------------------------ scene: light
static V3 sun_dir(void) { V3 l = { -0.55f, 0.62f, 0.38f }; float n = sqrtf(l.x * l.x + l.y * l.y + l.z * l.z); l.x /= n; l.y /= n; l.z /= n; return l; }

static void bake_light(Map3D* m) {
  V3 L = sun_dir();
  int W = 64 * SHR;
  for(int sy = m->by0 * SHR; sy < m->by1 * SHR; sy++) for(int sx = m->bx0 * SHR; sx < m->bx1 * SHR; sx++) {
    float x = (sx + 0.5f) / SHR, z = (sy + 0.5f) / SHR;
    float e = 0.15f;
    float hx = height_at(m, x + e, z) - height_at(m, x - e, z), hz = height_at(m, x, z + e) - height_at(m, x, z - e);
    V3 n = { -hx / (2 * e), 1, -hz / (2 * e) }; float nl = sqrtf(n.x * n.x + n.y * n.y + n.z * n.z);
    float lam = clampf((n.x * L.x + n.y * L.y + n.z * L.z) / nl, 0, 1);
    float sh = 1;
    if(m->opt.lighting) {
      float h0 = height_at(m, x, z) + 0.02f;
      for(float d = 0.25f; d < 10; d += 0.25f) {
        float px = x + L.x * d, pz = z + L.z * d, py = h0 + L.y * d;   // walk towards the sun
        if(px < m->bx0 || px >= m->bx1 || pz < m->by0 || pz >= m->by1) break;
        if(height_at(m, px, pz) > py) { sh = 0; break; }
      }
    }
    float v = m->opt.lighting ? 0.62f + 0.72f * lam * sh : 1.0f;
    m->light[sy * W + sx] = (uint8_t)clampf(v * 127.5f, 0, 255);
  }
  if(!m->opt.lighting) return;
  // shadows of the stood-up pictures: each opaque pixel projected along the sun onto the ground
  for(int i = 0; i < m->nb; i++) {
    Board* b = &m->boards[i];
    for(int py = 0; py < b->ah; py += 1) for(int px = 0; px < b->aw; px += 1) {
      if(!(m->atlas[(b->ay + py) * m->atlasW + b->ax + px] >> 24)) continue;
      float wx = b->x - b->w / 2 + (px + 0.5f) / b->aw * b->w, wy = (b->ah - py - 0.5f) / b->ah * b->h;
      float gx = wx - L.x * wy / L.y, gz = b->z - L.z * wy / L.y;     // sun ray down to the base height
      int sx = (int)(gx * SHR), sz = (int)(gz * SHR);
      for(int oy = 0; oy < 2; oy++) for(int ox = 0; ox < 2; ox++) {
        int X = sx + ox, Z = sz + oy;
        if(X < m->bx0 * SHR || X >= m->bx1 * SHR || Z < m->by0 * SHR || Z >= m->by1 * SHR) continue;
        uint8_t* l = &m->light[Z * W + X]; if(*l > 82) *l = 82;
      }
    }
  }
}

// ------------------------------------------------------------------ scene: ground picture
static void build_ground(Map3D* m, const Ppu* p, const uint8_t* ram, uint16_t mask) {
  for(int y = m->by0; y < m->by1; y++) for(int x = m->bx0; x < m->bx1; x++) {
    int idx = rd16(ram, MAP_GRID + y * 128 + x * 2) & mask;
    draw_metatile(p, ram, idx, m->raw + y * 16 * 1024 + x * 16, 1024);
  }
}
static void light_ground(Map3D* m) {
  int W = 64 * SHR;
  for(int y = m->by0 * 16; y < m->by1 * 16; y++) for(int x = m->bx0 * 16; x < m->bx1 * 16; x++) {
    int cell = (y >> 4) * 64 + (x >> 4);
    uint32_t c = m->cellRemap[cell] ? m->plainPix[(y & 15) * 16 + (x & 15)] : m->raw[y * 1024 + x]; // grass under stood-up things
    // bilinear light
    float fx = x * (float)SHR / 16 - 0.5f, fy = y * (float)SHR / 16 - 0.5f;
    int ix = (int)floorf(fx), iy = (int)floorf(fy); float ax = fx - ix, ay = fy - iy;
    int x0 = ix < m->bx0 * SHR ? m->bx0 * SHR : ix, x1 = ix + 1 >= m->bx1 * SHR ? m->bx1 * SHR - 1 : ix + 1;
    int y0 = iy < m->by0 * SHR ? m->by0 * SHR : iy, y1 = iy + 1 >= m->by1 * SHR ? m->by1 * SHR - 1 : iy + 1;
    float l = (m->light[y0 * W + x0] * (1 - ax) + m->light[y0 * W + x1] * ax) * (1 - ay) + (m->light[y1 * W + x0] * (1 - ax) + m->light[y1 * W + x1] * ax) * ay;
    l /= 127.5f;
    // warm sun, cool shade
    float lr = l * (l > 1 ? 1.04f : 0.96f), lg = l, lb = l * (l > 1 ? 0.9f : 1.1f);
    int r = (int)(((c >> 16) & 255) * lr), g = (int)(((c >> 8) & 255) * lg), b = (int)((c & 255) * lb);
    if(r > 255) r = 255; if(g > 255) g = 255; if(b > 255) b = 255;
    m->tex[y * 1024 + x] = ((uint32_t)is_water(m->terr[cell]) << 24) | (r << 16) | (g << 8) | b;
  }
}

static void rebuild(Map3D* m, int geometry) {
  Ppu* p = m->snes->ppu; const uint8_t* ram = m->snes->ram;
  uint16_t mask = rd16(ram, MAP_MASK); if(!mask || mask > 0x3ff) mask = 0x3ff;
  if(geometry) {
    for(int y = 0; y < 64; y++) for(int x = 0; x < 64; x++) m->terr[y * 64 + x] = ram[MAP_TERRAIN + (rd16(ram, MAP_GRID + y * 128 + x * 2) & mask)];
    solve_heights(m);
  }
  build_ground(m, p, ram, mask);
  if(geometry) {
    build_boards(m, p, ram, mask);
    bake_light(m);
  }
  draw_metatile(p, ram, m->plainTile, m->plainPix, 16);
  light_ground(m);
}

// ------------------------------------------------------------------ units from OAM
static void collect_units(Map3D* m) {
  Ppu* p = m->snes->ppu;
  m->nu = 0; int cx = 0;
  memset(m->unitPix, 0, m->unitPixW * m->unitPixH * 4);
  // the map cursor: its corner sprites, put together at unitPix (0, 96)
  int cmx = 9999, cmy = 9999, cMx = -9999, cMy = -9999, nCur = 0;
  for(int pass = 0; pass < 2; pass++) for(int i = 0; i < 128; i++) {
    uint16_t a = m->oam[i * 2 + 1], w0 = m->oam[i * 2];
    int hb = (m->highOam[i >> 2] >> ((i & 3) * 2)) & 3, t = a & 0x1ff, pal = (a >> 9) & 7;
    if((hb >> 1) || pal || !(t == 0 || t == 1 || t == 16 || t == 17)) continue;
    int x = w0 & 0xff, y = w0 >> 8; if(hb & 1) x -= 256;
    if(y >= 224) continue;
    if(pass == 0) { if(x < cmx) cmx = x; if(y < cmy) cmy = y; if(x + 8 > cMx) cMx = x + 8; if(y + 8 > cMy) cMy = y + 8; nCur++; continue; }
    if(cMx - cmx > 32 || cMy - cmy > 32) break;
    draw_tile(p, (a & 0x100) ? m->objAdr2 : m->objAdr1, t & 0xff, 8, (a >> 14) & 1, (a >> 15) & 1,
              m->unitPix + (96 + y - cmy) * m->unitPixW + (x - cmx), m->unitPixW, 1);
  }
  m->curOn = nCur > 0 && cMx - cmx <= 32 && cMy - cmy <= 32;
  if(m->curOn) { m->curX = (cmx + m->scrollX) / 16.0f; m->curZ = (cmy + m->scrollY) / 16.0f; m->curW = (cMx - cmx) / 16.0f; m->curH = (cMy - cmy) / 16.0f; }
  // the unit sprites on screen
  static const int sizes[8][2] = {{8,16},{8,32},{8,64},{16,32},{16,64},{32,64},{16,32},{16,32}};
  int sz = sizes[m->objSize & 7][1];
  if(sz > 32) return;
  int sx[128], sy[128], sa[128], ns = 0, used[128];
  for(int i = 0; i < 128; i++) {
    uint16_t a = m->oam[i * 2 + 1], w0 = m->oam[i * 2];
    int hb = (m->highOam[i >> 2] >> ((i & 3) * 2)) & 3;
    int big = hb >> 1, prio = (a >> 12) & 3, pal = (a >> 9) & 7;
    if(!(big && prio == 2 && pal >= 1)) continue;
    int x = w0 & 0xff, y = w0 >> 8; if(hb & 1) x -= 256;
    if(y >= 224 && y < 240) continue;
    if(y >= 240) y -= 256;
    sx[ns] = x; sy[ns] = y; sa[ns] = a; used[ns] = 0; ns++;
  }
  // a tall unit (mounted, lords) is two sprites, the top half right above the bottom one and two tiles on in VRAM:
  // put them together as one figure, so it stands up as one piece
  for(int i = 0; i < ns && m->nu < MAXU; i++) {
    if(used[i]) continue;
    int top = -1, bot = i;
    for(int j = 0; j < ns; j++) if(j != i && !used[j] && sx[j] == sx[i] && sy[j] == sy[i] - sz &&
        ((sa[j] ^ sa[i]) & 0xff00) == 0 && (sa[j] & 0xff) == ((sa[i] + 2) & 0xff)) { top = j; break; }
    if(top < 0) for(int j = 0; j < ns; j++) if(j != i && !used[j] && sx[j] == sx[i] && sy[j] == sy[i] + sz &&
        ((sa[j] ^ sa[i]) & 0xff00) == 0 && (sa[i] & 0xff) == ((sa[j] + 2) & 0xff)) { top = i; bot = j; break; }
    if(cx + sz > m->unitPixW) break;
    int parts[2] = { top, bot };
    for(int pp = 0; pp < 2; pp++) {
      int k = parts[pp]; if(k < 0) continue;
      used[k] = 1;
      int a = sa[k], tile = a & 0xff, hf = (a >> 14) & 1, vf = (a >> 15) & 1, pal = (a >> 9) & 7;
      uint16_t base = (a & 0x100) ? m->objAdr2 : m->objAdr1;
      int oy = top >= 0 && pp == 1 ? sz : 0;
      for(int ty = 0; ty < sz / 8; ty++) for(int tx = 0; tx < sz / 8; tx++) {
        int ux = hf ? sz / 8 - 1 - tx : tx, uy = vf ? sz / 8 - 1 - ty : ty;
        int t = (((tile >> 4) + uy) << 4) | (((tile & 15) + ux) & 15);
        draw_tile(p, base, t & 0xff, 8 + pal, hf, vf, m->unitPix + (oy + ty * 8) * m->unitPixW + cx + tx * 8, m->unitPixW, 1);
      }
    }
    Unit* u = &m->units[m->nu++];
    u->ax = cx; u->ay = 0; u->aw = sz; u->ah = top >= 0 ? sz * 2 : sz; cx += sz;
    float wx = sx[bot] + m->scrollX, wy = sy[bot] + m->scrollY;
    u->x = (wx + sz / 2.0f) / 16.0f; u->z = (wy + sz - 2) / 16.0f;
  }
}

// ------------------------------------------------------------------ camera and raster
static V3 v3(float x, float y, float z) { V3 r = { x, y, z }; return r; }
static V3 sub(V3 a, V3 b) { return v3(a.x - b.x, a.y - b.y, a.z - b.z); }
static float dot(V3 a, V3 b) { return a.x * b.x + a.y * b.y + a.z * b.z; }
static V3 norm(V3 a) { float n = sqrtf(dot(a, a)); return v3(a.x / n, a.y / n, a.z / n); }
static V3 cross(V3 a, V3 b) { return v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x); }


static int project(const Map3D* m, V3 p, float u, float v, SV* o) {
  V3 d = sub(p, m->cam);
  float z = dot(d, m->F); if(z < 0.2f) return 0;
  float x = dot(d, m->R), y = dot(d, m->U);
  o->sx = m->w * 0.5f + x / z * m->focal; o->sy = m->h * 0.5f - y / z * m->focal;
  o->iz = 1 / z; o->u = u / z; o->v = v / z;
  return 1;
}

// draw one triangle. mode 0: ground (tex = 1024-wide ground picture), 1: picture with alpha test
// (tex/tw = atlas, light = multiplier), 2: shadow blob (darkens, no depth write)
static void tri(Map3D* m, SV a, SV b, SV c, int mode, const uint32_t* tex, int tw, float light) {
  float minx = fminf(a.sx, fminf(b.sx, c.sx)), maxx = fmaxf(a.sx, fmaxf(b.sx, c.sx));
  float miny = fminf(a.sy, fminf(b.sy, c.sy)), maxy = fmaxf(a.sy, fmaxf(b.sy, c.sy));
  if(maxx < 0 || minx > m->w || maxy < 0 || miny > m->h) return;
  float area = (b.sx - a.sx) * (c.sy - a.sy) - (b.sy - a.sy) * (c.sx - a.sx);
  if(fabsf(area) < 1e-6f) return;
  if(m->ntris == m->capTris) { m->capTris = m->capTris ? m->capTris * 2 : 8192; m->tris = realloc(m->tris, m->capTris * sizeof(Tri)); }
  Tri* t = &m->tris[m->ntris++];
  t->a = a; t->b = b; t->c = c; t->mode = mode; t->tex = tex; t->tw = tw; t->light = light; t->zk = m->zk;
  t->y0 = (int)floorf(miny); t->y1 = (int)ceilf(maxy);
}

// rasterise one triangle, rows [ry0, ry1) only
static void raster(Map3D* m, const Tri* t, int ry0, int ry1) {
  SV a = t->a, b = t->b, c = t->c; int mode = t->mode, tw = t->tw; const uint32_t* tex = t->tex; float light = t->light;
  float minx = fminf(a.sx, fminf(b.sx, c.sx)), maxx = fmaxf(a.sx, fmaxf(b.sx, c.sx));
  int x0 = (int)floorf(minx), x1 = (int)ceilf(maxx), y0 = t->y0, y1 = t->y1;
  if(x0 < 0) x0 = 0; if(y0 < ry0) y0 = ry0; if(x1 > m->w - 1) x1 = m->w - 1; if(y1 > ry1 - 1) y1 = ry1 - 1;
  if(x0 > x1 || y0 > y1) return;
  float area = (b.sx - a.sx) * (c.sy - a.sy) - (b.sy - a.sy) * (c.sx - a.sx);
  float ia = 1 / area;
  int range = m->rangeOn;
  const uint8_t* rg = m->snes->ram + RANGE_GRID;
  float pulse = 0.38f + 0.1f * sinf((float)m->time * 4);
  float s0 = (b.sy - c.sy) * ia, s1 = (c.sy - a.sy) * ia, s2 = -(s0 + s1);
  for(int y = y0; y <= y1; y++) {
    float py = y + 0.5f;
    // the barycentric weights are linear along the row: find where all three are >= 0
    float k0 = (b.sx * (c.sy - py) - (b.sy - py) * c.sx) * ia, k1 = (c.sx * (a.sy - py) - (c.sy - py) * a.sx) * ia, k2 = 1 - k0 - k1;
    float lo = (float)x0 + 0.5f, hi = (float)x1 + 0.5f;
    #define SPAN(sl, k) if(sl > 1e-12f) { float q = -(k) / sl; if(q > lo) lo = q; } else if(sl < -1e-12f) { float q = -(k) / sl; if(q < hi) hi = q; } else if((k) < 0) hi = -1e9f;
    SPAN(s0, k0) SPAN(s1, k1) SPAN(s2, k2)
    #undef SPAN
    if(lo > hi) continue;
    int xa = (int)ceilf(lo - 0.5f - 1e-4f), xb = (int)floorf(hi - 0.5f + 1e-4f);
    if(xa < x0) xa = x0; if(xb > x1) xb = x1;
    for(int x = xa; x <= xb; x++) {
      float px = x + 0.5f;
      float w0 = s0 * px + k0, w1 = s1 * px + k1;
      float w2 = 1 - w0 - w1;
      if(w0 < 0 || w1 < 0 || w2 < 0) continue;
      float iz = w0 * a.iz + w1 * b.iz + w2 * c.iz;
      int k = y * m->w + x;
      if(iz * t->zk <= m->iz[k]) continue;
      float zz = 1 / iz;
      float u = (w0 * a.u + w1 * b.u + w2 * c.u) * zz, v = (w0 * a.v + w1 * b.v + w2 * c.v) * zz;
      if(mode == 2) { // blob: u, v in -1..1
        float d = u * u + v * v; if(d > 1) continue;
        uint32_t c0 = m->col[k]; float f = 1 - 0.42f * (1 - d);
        m->col[k] = (uint32_t)(((c0 >> 16) & 255) * f) << 16 | (uint32_t)(((c0 >> 8) & 255) * f) << 8 | (uint32_t)((c0 & 255) * f);
        continue;
      }
      int tu = (int)u, tv = (int)v;
      if(mode == 0) {
        if(tu < 0) tu = 0; if(tu > 1023) tu = 1023; if(tv < 0) tv = 0; if(tv > 1023) tv = 1023;
        uint32_t c0 = tex[tv * 1024 + tu];
        int r = (c0 >> 16) & 255, g = (c0 >> 8) & 255, bl = c0 & 255;
        if(c0 >> 24) { // water: sky sheen and sparkles
          float s = 0.5f + 0.5f * sinf(tu * 0.7f + tv * 0.35f + (float)m->time * 2.2f) * sinf(tv * 0.9f - (float)m->time * 1.7f);
          r = (int)(r * 0.78f + 60 * s); g = (int)(g * 0.82f + 80 * s); bl = (int)(bl * 0.9f + 100 * s);
          if(s > 0.97f) { r = g = bl = 250; }
        }
        if(range) {
          uint8_t rv = rg[(tv >> 4) * 64 + (tu >> 4)];
          if(rv) { int tr = rv & 0x80 ? 230 : 70, tg = rv & 0x80 ? 70 : 120, tb = rv & 0x80 ? 70 : 255;
            r = (int)(r + (tr - r) * pulse); g = (int)(g + (tg - g) * pulse); bl = (int)(bl + (tb - bl) * pulse); }
        }
        if(r > 255) r = 255; if(g > 255) g = 255; if(bl > 255) bl = 255;
        m->col[k] = 0xff000000u | r << 16 | g << 8 | bl;
      } else {
        uint32_t c0 = tex[tv * tw + tu];
        if(!(c0 >> 24)) continue;
        int r = (int)(((c0 >> 16) & 255) * light), g = (int)(((c0 >> 8) & 255) * light), bl = (int)((c0 & 255) * light * 0.97f);
        if(r > 255) r = 255; if(g > 255) g = 255; if(bl > 255) bl = 255;
        m->col[k] = 0xff000000u | r << 16 | g << 8 | bl;
      }
      m->iz[k] = iz;
    }
  }
}

static void quad(Map3D* m, V3 p0, V3 p1, V3 p2, V3 p3, float u0, float v0, float u1, float v1, int mode, const uint32_t* tex, int tw, float light) {
  // p0 top-left, p1 top-right, p2 bottom-left, p3 bottom-right
  SV a, b, c, d;
  if(!project(m, p0, u0, v0, &a) || !project(m, p1, u1, v0, &b) || !project(m, p2, u0, v1, &c) || !project(m, p3, u1, v1, &d)) return;
  tri(m, a, b, c, mode, tex, tw, light); tri(m, b, d, c, mode, tex, tw, light);
}

// upright picture standing at (x, ground, z), facing the camera (leaning back with it so it isn't squashed)
static void stand_at(Map3D* m, V3 feet, float w, float h, int ax, int ay, int aw, int ah, const uint32_t* tex, int tw, float light, float lean) {
  V3 up = norm(v3(m->U.x * lean, (1 - lean) + m->U.y * lean, m->U.z * lean));
  V3 bl = v3(feet.x - w / 2, feet.y, feet.z), br = v3(feet.x + w / 2, feet.y, feet.z);
  V3 tl = v3(bl.x + up.x * h, bl.y + up.y * h, bl.z + up.z * h), tr = v3(br.x + up.x * h, br.y + up.y * h, br.z + up.z * h);
  quad(m, tl, tr, bl, br, ax + 0.001f, ay + 0.001f, ax + aw - 0.001f, ay + ah - 0.001f, 1, tex, tw, light);
}
static void stand(Map3D* m, float x, float z, float w, float h, int ax, int ay, int aw, int ah, const uint32_t* tex, int tw, float light, float lean) {
  stand_at(m, v3(x, height_at(m, x, z) - 0.04f, z), w, h, ax, ay, aw, ah, tex, tw, light, lean);
}

// ------------------------------------------------------------------ post: blur, glow, grade, overlay
static void box_h(const uint32_t* src, uint32_t* dst, int w, int h, int r, int ya, int yb) {
  (void)h;
  for(int y = ya; y < yb; y++) {
    const uint32_t* s = src + y * w; uint32_t* d = dst + y * w;
    int sr = 0, sg = 0, sb = 0, n = 2 * r + 1;
    for(int i = -r; i <= r; i++) { uint32_t c = s[i < 0 ? 0 : i >= w ? w - 1 : i]; sr += (c >> 16) & 255; sg += (c >> 8) & 255; sb += c & 255; }
    for(int x = 0; x < w; x++) {
      d[x] = (uint32_t)(sr / n) << 16 | (uint32_t)(sg / n) << 8 | (uint32_t)(sb / n);
      uint32_t a = s[x - r < 0 ? 0 : x - r], b = s[x + r + 1 >= w ? w - 1 : x + r + 1];
      sr += ((b >> 16) & 255) - ((a >> 16) & 255); sg += ((b >> 8) & 255) - ((a >> 8) & 255); sb += (b & 255) - (a & 255);
    }
  }
}
static void box_v(const uint32_t* src, uint32_t* dst, int w, int h, int r, int xa, int xb) {
  for(int x = xa; x < xb; x++) {
    int sr = 0, sg = 0, sb = 0, n = 2 * r + 1;
    for(int i = -r; i <= r; i++) { uint32_t c = src[(i < 0 ? 0 : i >= h ? h - 1 : i) * w + x]; sr += (c >> 16) & 255; sg += (c >> 8) & 255; sb += c & 255; }
    for(int y = 0; y < h; y++) {
      dst[y * w + x] = (uint32_t)(sr / n) << 16 | (uint32_t)(sg / n) << 8 | (uint32_t)(sb / n);
      uint32_t a = src[(y - r < 0 ? 0 : y - r) * w + x], b = src[(y + r + 1 >= h ? h - 1 : y + r + 1) * w + x];
      sr += ((b >> 16) & 255) - ((a >> 16) & 255); sg += ((b >> 8) & 255) - ((a >> 8) & 255); sb += (b & 255) - (a & 255);
    }
  }
}
static void blur(uint32_t* img, uint32_t* tmp, int w, int h, int r, int passes) {
  for(int i = 0; i < passes; i++) { box_h(img, tmp, w, h, r, 0, h); box_v(tmp, img, w, h, r, 0, w); }
}
static void down2r(const uint32_t* src, int w, int h, uint32_t* dst, int ya, int yb) {
  int W = w / 2; (void)h;
  for(int y = ya; y < yb; y++) for(int x = 0; x < W; x++) {
    uint32_t a = src[(2 * y) * w + 2 * x], b = src[(2 * y) * w + 2 * x + 1], c = src[(2 * y + 1) * w + 2 * x], d = src[(2 * y + 1) * w + 2 * x + 1];
    dst[y * W + x] = ((((a >> 16) & 255) + ((b >> 16) & 255) + ((c >> 16) & 255) + ((d >> 16) & 255)) >> 2) << 16 |
                     ((((a >> 8) & 255) + ((b >> 8) & 255) + ((c >> 8) & 255) + ((d >> 8) & 255)) >> 2) << 8 |
                     (((a & 255) + (b & 255) + (c & 255) + (d & 255)) >> 2);
  }
}
static void down2(const uint32_t* src, int w, int h, uint32_t* dst) { down2r(src, w, h, dst, 0, h / 2); }
static inline uint32_t bilin(const uint32_t* img, int w, int h, float x, float y) {
  if(x < 0) x = 0; if(y < 0) y = 0; if(x > w - 1.001f) x = w - 1.001f; if(y > h - 1.001f) y = h - 1.001f;
  int ix = (int)x, iy = (int)y; float fx = x - ix, fy = y - iy;
  uint32_t a = img[iy * w + ix], b = img[iy * w + ix + 1], c = img[(iy + 1) * w + ix], d = img[(iy + 1) * w + ix + 1];
  float w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
  int r = (int)(((a >> 16) & 255) * w00 + ((b >> 16) & 255) * w10 + ((c >> 16) & 255) * w01 + ((d >> 16) & 255) * w11);
  int g = (int)(((a >> 8) & 255) * w00 + ((b >> 8) & 255) * w10 + ((c >> 8) & 255) * w01 + ((d >> 8) & 255) * w11);
  int bl = (int)((a & 255) * w00 + (b & 255) * w10 + (c & 255) * w01 + (d & 255) * w11);
  return (uint32_t)r << 16 | (uint32_t)g << 8 | (uint32_t)bl;
}

static void ensure_buffers(Map3D* m, int w, int h) {
  if(m->w == w && m->h == h && m->col) return;
  free(m->col); free(m->iz); free(m->tmp); free(m->half); free(m->quarter); free(m->bloom); free(m->vign); free(m->qUp); free(m->bUp);
  m->w = w; m->h = h;
  m->col = malloc(w * h * 4); m->iz = malloc(w * h * 4); m->tmp = malloc(w * h * 4);
  m->half = malloc((w / 2) * (h / 2) * 4); m->quarter = malloc((w / 4) * (h / 4) * 4); m->bloom = malloc((w / 4) * (h / 4) * 4);
  m->vign = malloc(w * h); m->qUp = malloc((w / 2) * (h / 2) * 4); m->bUp = malloc((w / 2) * (h / 2) * 4);
  for(int y = 0; y < h; y++) for(int x = 0; x < w; x++) {
    float dx = (x - w / 2.0f) / (w / 2.0f), dy = (y - h / 2.0f) / (h / 2.0f);
    float r = sqrtf(dx * dx * 0.8f + dy * dy);
    m->vign[y * w + x] = (uint8_t)(255 * (1 - clampf(r - 0.6f, 0, 1) * 0.5f));
  }
}

// ------------------------------------------------------------------ the frame
static int ram_matches(Map3D* m) {
  // the BG1 tiles on screen must be what the RAM map predicts (as fe4wide checks): otherwise this isn't the map
  Ppu* p = m->snes->ppu; const uint8_t* ram = m->snes->ram;
  uint16_t mask = rd16(ram, MAP_MASK); if(!mask || mask > 0x3ff) mask = 0x3ff;
  int bad = 0, n = 0;
  for(int sy = 16; sy < 208; sy += 16) for(int sx = 16; sx < 240; sx += 16) {
    int wx = sx + p->bgLayer[0].hScroll, wy = (sy + 1 + p->bgLayer[0].vScroll) & 0x3ff;
    uint16_t ring = p->vram[(0x5000 + ((wy >> 3) & 31) * 32 + ((wx >> 3) & 31)) & 0x7fff];
    uint16_t idx = rd16(ram, MAP_GRID + (wy >> 4) * 128 + (wx >> 4) * 2) & mask;
    int q = ((wx >> 3) & 1) * 2 + ((wy >> 3) & 1);
    uint16_t pred = rd16(ram, MAP_TILEDEFS + idx * 8 + q * 2) & 0xDFFF;
    n++; if(pred != (ring & 0xDFFF)) bad++;
  }
  return bad <= n / 20;
}

#ifdef MAP3D_PROF
#include <stdio.h>
#include <time.h>
static double prof_now(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec * 1e3 + t.tv_nsec / 1e6; }
#define PROF(name) do { double _n = prof_now(); fprintf(stderr, " %s %.1f", name, _n - _pt); _pt = _n; } while(0)
#else
#define PROF(name) do {} while(0)
#endif

// ------------------------------------------------------------------ the parallel parts
static void run_parts(Map3D* m, void (*job)(void*, int, int)) {
  int n = m->par && m->parParts > 1 ? m->parParts : 1;
  if(n > 1) m->par(job, m, n, m->parUser); else job(m, 0, 1);
}
static void job_raster(void* ctx, int part, int parts) {
  Map3D* m = ctx; int w = m->w, h = m->h;
  int y0 = h * part / parts, y1 = h * (part + 1) / parts;
  for(int y = y0; y < y1; y++) {
    // what lies beyond the diorama's edges: a dark backdrop, a little lighter towards the top
    float f = (float)y / h; int r = (int)(46 + (20 - 46) * f), g = (int)(52 + (22 - 52) * f), b = (int)(64 + (28 - 64) * f);
    uint32_t c = 0xff000000u | r << 16 | g << 8 | b;
    for(int x = 0; x < w; x++) { m->col[y * w + x] = c; m->iz[y * w + x] = 0; }
  }
  for(int i = 0; i < m->ntris; i++) { const Tri* t = &m->tris[i]; if(t->y1 >= y0 && t->y0 < y1) raster(m, t, y0, y1); }
  // haze with distance
  float dist = m->focusZ;
  for(int k = y0 * w; k < y1 * w; k++) {
    float iz = m->iz[k]; if(iz <= 0) continue;
    float z = 1 / iz; float f = clampf((z - dist * 1.3f) / (dist * 3.0f), 0, 0.55f);
    if(f <= 0) continue;
    uint32_t c = m->col[k];
    int r = (int)(((c >> 16) & 255) * (1 - f) + 233 * f), g = (int)(((c >> 8) & 255) * (1 - f) + 220 * f), b = (int)((c & 255) * (1 - f) + 194 * f);
    m->col[k] = 0xff000000u | r << 16 | g << 8 | b;
  }
}
// the half-size blur, in stages: 0 shrink, then (rows, columns) twice
static void job_half(void* ctx, int part, int parts) {
  Map3D* m = ctx; int hw = m->w / 2, hh = m->h / 2;
  int ya = hh * part / parts, yb = hh * (part + 1) / parts, xa = hw * part / parts, xb = hw * (part + 1) / parts;
  switch(m->stage) {
    case 0: down2r(m->col, m->w, m->h, m->half, ya, yb); break;
    case 1: case 3: box_h(m->half, m->tmp, hw, hh, 2, ya, yb); break;
    case 2: case 4: box_v(m->tmp, m->half, hw, hh, 2, xa, xb); break;
  }
}
static void job_final(void* ctx, int part, int parts) {
  Map3D* m = ctx; int w = m->w, h = m->h, hw = w / 2, hh = h / 2;
  uint32_t* out = m->outBuf;
  int y0 = h * part / parts, y1 = h * (part + 1) / parts;
  int dof256 = (int)(m->dofK * 256), bloom256 = (int)(m->bloomK * 256);
  float cocScale = 1 / (m->focusZ * 0.38f);
  // overlay placement: the game's 256x224 picture, scaled to the full height, centred
  for(int y = y0; y < y1; y++) {
    int oy = y * 224 / h, hy = y >> 1; if(hy >= hh) hy = hh - 1;
    const uint32_t* hrow = m->half + hy * hw; const uint32_t* qrow = m->qUp + hy * hw; const uint32_t* brow = m->bUp + hy * hw;
    for(int x = 0; x < w; x++) {
      int k = y * w + x, hx = x >> 1; if(hx >= hw) hx = hw - 1;
      uint32_t c = m->col[k];
      int r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
      if(dof256) {
        float iz = m->iz[k]; float z = iz > 0 ? 1 / iz : 1e4f;
        int coc = (int)(clampf(fabsf(z - m->focusZ) * cocScale, 0, 1) * dof256); // 0..256
        if(coc > 5) {
          uint32_t hb = hrow[hx], qb = qrow[hx];
          int w0 = 256 - coc * 2; if(w0 < 0) w0 = 0;
          int w2 = coc * 2 - 256; if(w2 < 0) w2 = 0;
          int w1 = 256 - w0 - w2;
          r = (r * w0 + (int)((hb >> 16) & 255) * w1 + (int)((qb >> 16) & 255) * w2) >> 8;
          g = (g * w0 + (int)((hb >> 8) & 255) * w1 + (int)((qb >> 8) & 255) * w2) >> 8;
          b = (b * w0 + (int)(hb & 255) * w1 + (int)(qb & 255) * w2) >> 8;
        }
      }
      if(bloom256) {
        uint32_t bl = brow[hx];
        r += (int)(((bl >> 16) & 255) * bloom256) >> 8; g += (int)(((bl >> 8) & 255) * bloom256) >> 8; b += (int)((bl & 255) * bloom256) >> 8;
      }
      // grade: a touch of contrast, warm highlights, cool shadows; vignette
      int lw = (r + g + b - 383) * 14 / 765;
      r = (((r - 128) * 1086) >> 10) + 128 + lw; b = (((b - 128) * 1086) >> 10) + 128 - lw; g = (((g - 128) * 1086) >> 10) + 128;
      int v = m->vign[k] + 1; r = (r * v) >> 8; g = (g * v) >> 8; b = (b * v) >> 8;
      r = r < 0 ? 0 : r > 255 ? 255 : r; g = g < 0 ? 0 : g > 255 ? 255 : g; b = b < 0 ? 0 : b > 255 ? 255 : b;
      uint32_t px = 0xff000000u | (uint32_t)r << 16 | (uint32_t)g << 8 | (uint32_t)b;
      // the game's windows and menus on top
      if(m->ocol[x] >= 0) {
        uint32_t o = m->ovl[oy * 256 + m->ocol[x]];
        if(o >> 24) px = o | 0xff000000u;
      }
      out[k] = px;
    }
  }
}

int map3d_render(Map3D* m, uint32_t* out, int w, int h, double t) {
#ifdef MAP3D_PROF
  double _pt = prof_now();
#endif
  if(!m->enabled || !m->snes || !m->isMap) return 0;
  Ppu* p = m->snes->ppu; const uint8_t* ram = m->snes->ram;
  int minx = rd16(ram, CAM_LIMITS), maxx = rd16(ram, CAM_LIMITS + 2), miny = rd16(ram, CAM_LIMITS + 4), maxy = rd16(ram, CAM_LIMITS + 6);
  if(minx > maxx || miny > maxy || maxx + 256 > 1024 || maxy + 224 > 1024) return 0;
  if(!ram_matches(m)) return 0;
  m->time = t;
  m->bx0 = minx >> 4; m->bx1 = (maxx + 256) >> 4; m->by0 = miny >> 4; m->by1 = (maxy + 224) >> 4;
  if(m->bx1 > 64) m->bx1 = 64; if(m->by1 > 64) m->by1 = 64;
  // what the scene is built from
  uint32_t gs = fnv(2166136261u, ram + MAP_TILEDEFS, 0x2800 + 64 * 128);
  gs = fnv(gs, &m->bx0, sizeof(int) * 4); gs = fnv(gs, ram + MAP_MASK, 2); gs ^= (uint32_t)m->opt.lighting * 0x9e3779b9u;
  uint32_t ts = fnv(2166136261u, p->vram, 0x8000); ts = fnv(ts, p->cgram, 256);
  if(gs != m->geoSig) { m->geoSig = gs; m->texSig = ts; rebuild(m, 1); m->texAge = 0; }
  else if(ts != m->texSig && ++m->texAge >= 6) { m->texSig = ts; m->texAge = 0; rebuild(m, 0); }
  PROF("rebuild");
  collect_units(m);
  ensure_buffers(m, w, h);
  // camera: looks at the middle of the game's own view
  float tx = (m->scrollX + 128) / 16.0f, tz = (m->scrollY + 112) / 16.0f;
  float pitch = clampf(m->opt.pitch, 25, 75) * 3.14159265f / 180;
  float dist = 21.0f * clampf(m->opt.zoom, 40, 250) / 100.0f;
  float ty = height_at(m, tx, tz) * 0.6f;
  V3 T = v3(tx, ty, tz);
  m->cam = v3(tx, ty + sinf(pitch) * dist, tz + cosf(pitch) * dist);
  m->F = norm(sub(T, m->cam)); m->R = norm(cross(m->F, v3(0, 1, 0))); m->U = cross(m->R, m->F);
  float fov = 30 * 3.14159265f / 180;
  m->focal = (h * 0.5f) / tanf(fov / 2);
  m->focusZ = dist;
  m->ntris = 0; m->zk = 1; m->dofK = m->opt.dof / 100.0f; m->bloomK = m->opt.bloom / 100.0f * 0.7f;
  // ground: the cells in view
  for(int cy = m->by0; cy < m->by1; cy++) for(int cx = m->bx0; cx < m->bx1; cx++) {
    float dz = cy + 0.5f - tz, dx = cx + 0.5f - tx;
    if(dz > dist * 0.2f + 2 || dz < -dist * 2.2f - 4 || fabsf(dx) > 24 + (tz - cy) * 0.9f * (dist / 21)) continue;
    const float* v = m->vh;
    V3 p00 = v3(cx, v[cy * 65 + cx], cy), p10 = v3(cx + 1, v[cy * 65 + cx + 1], cy);
    V3 p01 = v3(cx, v[(cy + 1) * 65 + cx], cy + 1), p11 = v3(cx + 1, v[(cy + 1) * 65 + cx + 1], cy + 1);
    quad(m, p00, p10, p01, p11, cx * 16, cy * 16, cx * 16 + 16, cy * 16 + 16, 0, m->tex, 1024, 1);
  }
  PROF("ground");
  // diorama edges: earth walls under the map's border
  {
    float lo = -6;
    for(int cx = m->bx0; cx < m->bx1; cx++) {
      int ys[2] = { m->by0, m->by1 };
      for(int e = 0; e < 2; e++) {
        float a = m->vh[ys[e] * 65 + cx], b = m->vh[ys[e] * 65 + cx + 1];
        static uint32_t earth[4] = { 0xff4a3a2c, 0xff4a3a2c, 0xff3e3024, 0xff3e3024 };
        quad(m, v3(cx, a, ys[e]), v3(cx + 1, b, ys[e]), v3(cx, lo, ys[e]), v3(cx + 1, lo, ys[e]), 0, 0, 1.99f, 1.99f, 1, earth, 2, 1);
      }
    }
    for(int cy = m->by0; cy < m->by1; cy++) {
      int xs[2] = { m->bx0, m->bx1 };
      for(int e = 0; e < 2; e++) {
        float a = m->vh[cy * 65 + xs[e]], b = m->vh[(cy + 1) * 65 + xs[e]];
        static uint32_t earth2[4] = { 0xff3a2e22, 0xff3a2e22, 0xff33281e, 0xff33281e };
        quad(m, v3(xs[e], a, cy), v3(xs[e], b, cy + 1), v3(xs[e], lo, cy), v3(xs[e], lo, cy + 1), 0, 0, 1.99f, 1.99f, 1, earth2, 2, 1);
      }
    }
  }
  // stood-up pictures
  int W = 64 * SHR;
  for(int i = 0; i < m->nb; i++) {
    Board* b = &m->boards[i];
    if(fabsf(b->x - tx) > 30 || b->z > tz + dist + 2 || b->z < tz - dist * 2.5f - 4) continue;
    int lx = (int)(b->x * SHR), lz = (int)((b->z - 0.3f) * SHR);
    float l = m->opt.lighting ? 0.8f + 0.35f * (m->light[(lz < 0 ? 0 : lz >= W ? W - 1 : lz) * W + (lx < 0 ? 0 : lx >= W ? W - 1 : lx)] / 255.0f) : 1;
    stand(m, b->x, b->z, b->w, b->h, b->ax, b->ay, b->aw, b->ah, m->atlas, m->atlasW, l, b->kind ? 0.55f : 0.7f);
  }
  PROF("boards");
  // units: shadow blobs, then the sprites
  for(int i = 0; i < m->nu; i++) {
    Unit* u = &m->units[i]; float g = height_at(m, u->x, u->z - 0.1f) + 0.03f;
    V3 a = v3(u->x - 0.45f, g, u->z - 0.42f), b = v3(u->x + 0.45f, g, u->z - 0.42f), c = v3(u->x - 0.45f, g, u->z + 0.12f), d = v3(u->x + 0.45f, g, u->z + 0.12f);
    SV A, B, C, D;
    if(project(m, a, -1, -1, &A) && project(m, b, 1, -1, &B) && project(m, c, -1, 1, &C) && project(m, d, 1, 1, &D)) {
      tri(m, A, B, C, 2, NULL, 0, 1); tri(m, B, D, C, 2, NULL, 0, 1);
    }
  }
  if(m->curOn) { // the map cursor, lying on the ground
    float x0 = m->curX, z0 = m->curZ, x1 = x0 + m->curW, z1 = z0 + m->curH, e = 0.08f;
    quad(m, v3(x0, height_at(m, x0, z0) + e, z0), v3(x1, height_at(m, x1, z0) + e, z0), v3(x0, height_at(m, x0, z1) + e, z1),
         v3(x1, height_at(m, x1, z1) + e, z1), 0.001f, 96.001f, m->curW * 16 - 0.001f, 96 + m->curH * 16 - 0.001f, 1, m->unitPix, m->unitPixW, 1.15f);
  }
  // units: farthest first, each drawn in front of everything on the cell it stands on (the tree, castle or village
  // picture there, the ground's bumps), so it is never hidden by its own terrain; things on cells nearer the camera
  // can still pass in front of it
  int order[MAXU];
  for(int i = 0; i < m->nu; i++) order[i] = i;
  for(int i = 1; i < m->nu; i++) { int k = order[i], j = i - 1; while(j >= 0 && m->units[order[j]].z > m->units[k].z) { order[j + 1] = order[j]; j--; } order[j + 1] = k; }
  for(int n = 0; n < m->nu; n++) {
    Unit* u = &m->units[order[n]];
    float s = u->aw / 16.0f * 1.12f, bz = u->z - 0.18f;
    int cx = (int)floorf(u->x), cz = (int)floorf(u->z - 0.5f);
    float g = height_at(m, u->x, bz);
    // the nearest point of what is on its cell: the cell's near edge (trees lean, so a little past it), or the top of
    // the building picture the cell lies under (it leans towards the camera)
    float dReal = dot(sub(v3(u->x, g, bz), m->cam), m->F), dTest = dot(sub(v3(u->x, g, cz + 1.45f), m->cam), m->F);
    int bi = cx >= 0 && cx < 64 && cz >= 0 && cz < 64 ? m->bldBoard[cz * 64 + cx] - 1 : -1;
    V3 feet = v3(u->x, g - 0.04f, bz);
    if(bi >= 0) {
      Board* b = &m->boards[bi]; float lean = 0.55f, bg = height_at(m, b->x, b->z);
      V3 up = norm(v3(m->U.x * lean, (1 - lean) + m->U.y * lean, m->U.z * lean));
      float dBase = dot(sub(v3(u->x, bg, b->z), m->cam), m->F);
      float dTop = dot(sub(v3(u->x, bg + up.y * b->h, b->z + up.z * b->h), m->cam), m->F);
      float d = fminf(dBase, dTop) - 0.3f; if(d < dTest) dTest = d;
      // on a castle or village: stand on its picture where the unit is on it in the flat map (the picture stands up,
      // so the spot is that far up the picture), just in front of it
      float rise = (b->z + 0.15f) - (u->z + 0.125f); if(rise < 0) rise = 0;
      rise *= b->h / (b->ah / 16.0f);
      feet = v3(u->x + up.x * rise - m->F.x * 0.06f, bg - 0.04f + up.y * rise - m->F.y * 0.06f, b->z + up.z * rise - m->F.z * 0.06f);
      dReal = dot(sub(feet, m->cam), m->F);
    }
    m->zk = dTest > 0.1f && dTest < dReal ? dReal / dTest : 1;
    stand_at(m, feet, s, s * u->ah / u->aw, u->ax, u->ay, u->aw, u->ah, m->unitPix, m->unitPixW, 1.08f, 0.85f);
  }
  m->zk = 1;
  PROF("scene");
  // sky, the triangles and haze, in bands of rows
  run_parts(m, job_raster);
  PROF("raster");
  // depth of field: blurred copies at 1/2 and 1/4 size, mixed in by distance from the focus
  int hw = w / 2, hh = h / 2, qw = w / 4, qh = h / 4;
  for(m->stage = 0; m->stage < 5; m->stage++) run_parts(m, job_half);
  down2(m->half, hw, hh, m->quarter); blur(m->quarter, m->tmp, qw, qh, 2, 2);
  // glow: bright parts of the quarter picture, spread wide
  for(int k = 0; k < qw * qh; k++) {
    uint32_t c = m->quarter[k]; int r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
    int l = (r * 3 + g * 6 + b) / 10; float f = clampf((l - 168) / 70.0f, 0, 1);
    m->bloom[k] = (uint32_t)(r * f) << 16 | (uint32_t)(g * f) << 8 | (uint32_t)(b * f);
  }
  blur(m->bloom, m->tmp, qw, qh, 5, 3);
  float dofK = m->dofK, bloomK = m->bloomK;
  PROF("dofbloom");
  // the quarter-size pictures brought up to half size, so each pixel below reads them directly
  for(int y = 0; y < hh; y++) for(int x = 0; x < hw; x++) {
    m->qUp[y * hw + x] = dofK > 0 ? bilin(m->quarter, qw, qh, x * 0.5f - 0.25f, y * 0.5f - 0.25f) : 0;
    m->bUp[y * hw + x] = bloomK > 0 ? bilin(m->bloom, qw, qh, x * 0.5f - 0.25f, y * 0.5f - 0.25f) : 0;
  }
  int ow = (int)(256.0f * h / 224.0f), ox = (w - ow) / 2;
  if(m->ocolW != w || m->ocolH != h) {
    free(m->ocol); m->ocol = malloc(w * sizeof(int)); m->ocolW = w; m->ocolH = h;
    for(int x = 0; x < w; x++) m->ocol[x] = x >= ox && x < ox + ow ? (x - ox) * 256 / ow : -1;
  }
  m->outBuf = out;
  run_parts(m, job_final);
  PROF("final");
#ifdef MAP3D_PROF
  fprintf(stderr, "\n");
#endif
  return 1;
}
