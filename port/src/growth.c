// Growth rates on the status screen (port 1.1).  What the game keeps (Project Naga ROM, traced in lsrun):
//
//   $0300      the game's mode: 7 = a unit's status screen (16 map, 0 opening and title, 1 start-up)
//   $0302      its step: 8 opening the screen, 9 showing it
//   $0304      the status screen's page: 0 Fighting Skill, 1 Personal Data, 2 Holy Blood
//              (BG2's vertical scroll is $3FF while page 0 stands still)
//   $056F      handle of the unit shown (L / R change it)
//   handle     +0 type: 0 playable, 2 named NPC / boss, 1 child, 3 generic
//              types 0-2: +7 ptr24 personal record (ROM record + 13; a child's block in RAM, the same layout)
//              type 3:    +10 ptr24 ROM record + 1 (class at record + 5)
//   personal   +7 HP, +8..+14 Str Mag Skl Spd Def Res Lck growths (%); a child's were combined from the
//              parents when it was made ($87:A9EA), so its block holds the real ones
//   classes    $83:8FC5, 31 bytes each: +8 HP, +9..+14 Str Mag Skl Spd Def Res growths (generic units level
//              with these; no Luck growth).  Found the way the game does ($87:A49D): word $83:8006 = T, record =
//              $83:8000 + T + word $83:(8000 + T + 2 x class), so classes an editor added are found too.
// Named units level up with their personal growths only (checked: 100% Str/Skl/Def raised exactly those).
#include <string.h>
#include "growth.h"

#define BANK83 0x030000          // file offset of bank $83 ($83:8000 is at +0x8000)
#define CLASS_SIZE 31

static int32_t class_record(const uint8_t* rom, uint32_t romLen, int cls) {
  if(romLen < BANK83 + 0x10000) return -1;
  const uint8_t* b = rom + BANK83;
  uint16_t t = b[0x8006] | b[0x8007] << 8;
  uint16_t at = (uint16_t)(0x8000 + t + 2 * cls);
  uint16_t e = b[at] | b[(uint16_t)(at + 1)] << 8;
  uint16_t rec = (uint16_t)(e + t + 0x8000);
  if(rec < 0x8000 || rec > 0x10000 - CLASS_SIZE) return -1;
  return BANK83 + rec;
}

static int w16(const uint8_t* r, uint32_t a) { return r[a] | r[a + 1] << 8; }

static int32_t rom_off(uint8_t bank, int addr, int romLen) {
  int32_t o;
  if(bank >= 0xC0) o = (bank - 0xC0) << 16 | addr;
  else if(bank >= 0x80 && addr >= 0x8000) o = (bank - 0x80) << 16 | addr;
  else if(bank >= 0x40 && bank < 0x7E) o = 0x400000 | (bank - 0x40) << 16 | addr;
  else return -1;
  return o + 32 <= romLen ? o : -1;
}

// a 24-bit pointer at RAM address a: into RAM (returns offset in ram, *inRom = 0) or ROM (*inRom = 1)
static int32_t follow(const uint8_t* r, uint32_t a, int romLen, int* inRom) {
  uint8_t b = r[a + 2]; int p = w16(r, a);
  if(b == 0x7E || b == 0x7F) { *inRom = 0; int32_t o = (b - 0x7E) * 0x10000 + p; return o + 32 <= 0x20000 ? o : -1; }
  *inRom = 1; return rom_off(b, p, romLen);
}

void growth_read(const uint8_t* r, const uint8_t* rom, int romLen, int bg2v, int bg2on, GrowthInfo* g) {
  memset(g, 0, sizeof *g);
  if(w16(r, 0x300) != 7 || w16(r, 0x302) != 9 || r[0x304] != 0 || (bg2v & 0x3FF) != 0x3FF || !bg2on) return;
  uint32_t h = w16(r, 0x56F);
  if(h < 0x2000 || h > 0xFFC0) return;
  static const int order[7] = { 0, 1, 2, 3, 6, 4, 5 };   // screen order: Str Mag Skl Spd Lck Def Res
  int type = r[h], inRom;
  if(type <= 2) {
    int32_t p = follow(r, h + 7, romLen, &inRom);
    if(p < 0) return;
    const uint8_t* d = (inRom ? rom : r) + p;
    g->kind = type == 1 || !inRom ? GROWTH_CHILD : GROWTH_PERSONAL;
    g->hp = d[7];
    for(int i = 0; i < 7; i++) g->stat[i] = d[8 + order[i]];
  } else if(type == 3) {
    int32_t p = follow(r, h + 10, romLen, &inRom);
    if(p < 0 || !inRom) return;
    int cls = rom[p + 4];
    int32_t ca = cls < 128 ? class_record(rom, romLen, cls) : -1;
    if(ca < 0) return;
    const uint8_t* c = rom + ca;
    g->kind = GROWTH_CLASS;
    g->hp = c[8];
    for(int i = 0; i < 7; i++) g->stat[i] = order[i] == 6 ? -1 : c[9 + order[i]];
  } else return;
  g->handle = (uint16_t)h;
  g->ok = 1;
}

// ---------------------------------------------------------------------------------------------------------
// Drawing them into the status screen itself (port 1.1), in the game's own lettering: the screen's text is
// BG3 (2 bpp; map $5800, tiles $4000 on the Prologue's status screen; read from the PPU each frame).
//   big digits: tile $120 + d (top half) and $130 + d (bottom), palette 6, priority  -> entry $3920 for "0"
//   "Fighting Skill" header: tiles $60-$69 / $70-$79 at rows 11-12, columns 3-12 (palette 1)
//   stats: rows 13-26 (two rows each), values right-aligned at column 11;  HP: rows 7-8, "33/33" at cols 5-9
// The header becomes "Growth Rates" (drawn here in the header's colours: colour 2 letters, colour 3 edge) and
// tile $69/$79 a "%" (colour 2 with a colour 1 outline, like the digits; shown in the digits' palette 6); the
// numbers use the game's digit tiles straight from VRAM.  What was there is
// put back when the growth rates are switched off or the page changes.
#define G_HEAD_ROW 11
#define G_HEAD_COL 3
#define G_STAT_ROW 13
#define G_HP_ROW 7

// letter strokes ('#'); the outline is added around them
typedef struct { char c; int w, top; const char* rows[8]; } GGlyph;
static const GGlyph G_FONT[] = {
  { 'G', 5, 0, { ".###.", "#...#", "#....", "#....", "#.###", "#...#", "#...#", ".###." } },
  { 'R', 5, 0, { "####.", "#...#", "#...#", "####.", "#.#..", "#..#.", "#...#", "#...#" } },
  { 'r', 4, 2, { "#.##", "##..", "#...", "#...", "#...", "#...", "", "" } },
  { 'o', 4, 2, { ".##.", "#..#", "#..#", "#..#", "#..#", ".##.", "", "" } },
  { 'w', 5, 2, { "#...#", "#...#", "#.#.#", "#.#.#", "#.#.#", ".#.#.", "", "" } },
  { 't', 4, 0, { ".#..", ".#..", "###.", ".#..", ".#..", ".#..", ".#..", "..##" } },
  { 'h', 4, 0, { "#...", "#...", "###.", "#..#", "#..#", "#..#", "#..#", "#..#" } },
  { 'a', 4, 2, { ".##.", "...#", ".###", "#..#", "#..#", ".###", "", "" } },
  { 'e', 4, 2, { ".##.", "#..#", "####", "#...", "#..#", ".##.", "", "" } },
  { 's', 4, 2, { ".###", "#...", ".##.", "...#", "...#", "###.", "", "" } },
  { '%', 6, 2, { "##...#", "##..#.", "...#..", "..#...", ".#..##", "#...##", "", "" } },
};

// draws text into a 2bpp-colour bitmap (w x 16): fill 2, outline 1; returns the width used
static int g_text(uint8_t* bm, int bw, int x, const char* s, int draw, int outline) {
  int x0 = x;
  for(; *s; s++) {
    if(*s == ' ') { x += 3; continue; }
    const GGlyph* g = NULL;
    for(unsigned i = 0; i < sizeof G_FONT / sizeof *G_FONT; i++) if(G_FONT[i].c == *s) g = &G_FONT[i];
    if(!g) continue;
    if(draw)
      for(int r = 0; r < 8; r++)
        for(int c = 0; c < g->w && g->rows[r][c]; c++)
          if(g->rows[r][c] == '#') {
            int px = x + c, py = 4 + g->top + r;
            for(int dy = -1; dy <= 1; dy++) for(int dx = -1; dx <= 1; dx++) {
              int qx = px + dx, qy = py + dy;
              if(qx >= 0 && qx < bw && qy >= 0 && qy < 16 && !bm[qy * bw + qx]) bm[qy * bw + qx] = (uint8_t)outline;
            }
          }
    if(draw)
      for(int r = 0; r < 8; r++)
        for(int c = 0; c < g->w && g->rows[r][c]; c++)
          if(g->rows[r][c] == '#' && x + c < bw) bm[(4 + g->top + r) * bw + x + c] = 2;
    x += g->w + 1;
  }
  return x - x0 - 1;
}

// 8 x 16 pixels of a bitmap -> the two 2bpp tiles (top, bottom) as VRAM words
static void g_tiles(const uint8_t* bm, int bw, int x0, uint16_t* top, uint16_t* bottom) {
  for(int y = 0; y < 16; y++) {
    uint8_t p0 = 0, p1 = 0;
    for(int x = 0; x < 8; x++) { int v = bm[y * bw + x0 + x]; p0 |= (v & 1) << (7 - x); p1 |= (v >> 1 & 1) << (7 - x); }
    (y < 8 ? top : bottom)[y & 7] = p0 | p1 << 8;
  }
}

#define G_MAX 512
static uint16_t gAddr[G_MAX], gOurs[G_MAX], gOrig[G_MAX];
static int gN, gApplied;

static void g_put(uint16_t a, uint16_t v, uint16_t* want, uint16_t* addr, int* n) { if(*n < G_MAX) { addr[*n] = a & 0x7FFF; want[*n] = v; (*n)++; } }

void growth_vram(uint16_t* vram, int mapAdr, int chrAdr, const GrowthInfo* g, int show) {
  if(!show || !g->ok) {
    if(gApplied) for(int i = 0; i < gN; i++) if(vram[gAddr[i]] == gOurs[i]) vram[gAddr[i]] = gOrig[i];
    gApplied = 0;
    return;
  }
#define MAPW(col, row) ((uint16_t)(mapAdr + (row) * 32 + (col)))
  if(!gApplied) {   // only on the screen this was made for: the header and a digit where they should be
    int h = vram[MAPW(G_HEAD_COL, G_HEAD_ROW) & 0x7FFF] & 0x3FF, d = vram[MAPW(11, G_STAT_ROW) & 0x7FFF] & 0x3FF;
    if(h != 0x60 || d < 0x120 || d > 0x129) return;
  }
  uint16_t want[G_MAX], addr[G_MAX]; int n = 0;
  // header "Growth Rates" in columns 3-11 and "%" in the tile of column 12
  uint8_t bm[80 * 16] = { 0 };
  int tw = g_text(bm, 80, 0, "Growth Rates", 0, 3);
  g_text(bm, 80, (72 - tw) / 2, "Growth Rates", 1, 3);   // the header's colours: dark letters, light edge
  uint8_t pc[8 * 16] = { 0 };
  g_text(pc, 8, 1, "%", 1, 1);                            // the digits' colours
  for(int c = 0; c < 10; c++) {
    uint16_t top[8], bot[8];
    if(c < 9) g_tiles(bm, 80, c * 8, top, bot); else g_tiles(pc, 8, 0, top, bot);
    for(int y = 0; y < 8; y++) {
      g_put(chrAdr + (0x60 + c) * 8 + y, top[y], want, addr, &n);
      g_put(chrAdr + (0x70 + c) * 8 + y, bot[y], want, addr, &n);
    }
    uint16_t e = 0x2400;                                  // palette 1 (the header's), in front
    g_put(MAPW(G_HEAD_COL + c, G_HEAD_ROW), c < 9 ? e | (0x60 + c) : 0x004E, want, addr, &n);
    g_put(MAPW(G_HEAD_COL + c, G_HEAD_ROW + 1), c < 9 ? e | (0x70 + c) : 0x004E, want, addr, &n);
  }
  // numbers: digits right-aligned ending at lastCol, then "%"
  struct { int row, firstCol, lastCol, v; } nums[8];
  nums[0].row = G_HP_ROW; nums[0].firstCol = 5; nums[0].lastCol = 7; nums[0].v = g->hp;
  for(int i = 0; i < 7; i++) { nums[1 + i].row = G_STAT_ROW + 2 * i; nums[1 + i].firstCol = 9; nums[1 + i].lastCol = 11; nums[1 + i].v = g->stat[i]; }
  for(int k = 0; k < 8; k++) {
    int v = nums[k].v, col = nums[k].lastCol;
    uint16_t topE[6], botE[6]; int cols = nums[k].lastCol - nums[k].firstCol + 1;
    for(int i = 0; i <= cols + (k == 0); i++) topE[i] = botE[i] = 0x004E;   // blank
    if(v >= 0) {
      topE[cols] = 0x3800 | 0x69; botE[cols] = 0x3800 | 0x79;            // "%" after the digits
      for(int i = cols - 1; i >= 0; i--) {
        topE[i] = 0x3800 | (0x120 + v % 10); botE[i] = 0x3800 | (0x130 + v % 10);
        v /= 10; if(!v) break;
      }
    }
    for(int i = 0; i <= cols + (k == 0); i++) {
      g_put(MAPW(nums[k].firstCol + i, nums[k].row), topE[i], want, addr, &n);
      g_put(MAPW(nums[k].firstCol + i, nums[k].row + 1), botE[i], want, addr, &n);
    }
    (void)col;
  }
  // write; keep what the game had (again whenever the game has redrawn a cell, e.g. another unit)
  for(int i = 0; i < n; i++) {
    uint16_t cur = vram[addr[i]];
    if(!gApplied || i >= gN || gAddr[i] != addr[i] || cur != gOurs[i]) gOrig[i] = cur;
    gAddr[i] = addr[i]; gOurs[i] = want[i];
    vram[addr[i]] = want[i];
  }
  gN = n; gApplied = 1;
#undef MAPW
}

void growth_vram_forget(void) { gApplied = 0; gN = 0; }
