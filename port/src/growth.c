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
//              with these; no Luck growth)
// Named units level up with their personal growths only (checked: 100% Str/Skl/Def raised exactly those).
#include <string.h>
#include "growth.h"

#define CLASSES_OFF 0x038FC5
#define CLASS_SIZE 31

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
    if(cls >= 128 || CLASSES_OFF + (cls + 1) * CLASS_SIZE > romLen) return;
    const uint8_t* c = rom + CLASSES_OFF + cls * CLASS_SIZE;
    g->kind = GROWTH_CLASS;
    g->hp = c[8];
    for(int i = 0; i < 7; i++) g->stat[i] = order[i] == 6 ? -1 : c[9 + order[i]];
  } else return;
  g->handle = (uint16_t)h;
  g->ok = 1;
}
