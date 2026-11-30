// Growth rates on the status screen (port 1.1): press Select on the status screen's first page.
#ifndef FE4_GROWTH_H
#define FE4_GROWTH_H
#include <stdint.h>
#ifdef __cplusplus
extern "C" {
#endif

enum { GROWTH_PERSONAL, GROWTH_CHILD, GROWTH_CLASS };

typedef struct GrowthInfo {
  int ok;              // a unit's status screen is showing its first page (Fighting Skill), standing still
  uint16_t handle;     // the unit shown ($056F)
  int kind;            // GROWTH_PERSONAL (named units), GROWTH_CHILD (inherited), GROWTH_CLASS (generic units)
  int hp;              // %
  int stat[7];         // Str Mag Skl Spd Lck Def Res, in the order the screen lists them; -1 = none
} GrowthInfo;

// ram = WRAM (128 KB); bg2v = BG2's vertical scroll; bg2on = BG2 on the main screen
void growth_read(const uint8_t* ram, const uint8_t* rom, int romLen, int bg2v, int bg2on, GrowthInfo* g);
// shows them in the status screen itself (VRAM: BG3's map and tile word addresses), or puts back what was there
void growth_vram(uint16_t* vram, int mapAdr, int chrAdr, const GrowthInfo* g, int show);
void growth_vram_forget(void);   // the screen was replaced (state loaded, reset): nothing to put back

#ifdef __cplusplus
}
#endif
#endif
