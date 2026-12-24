// FE4 3D map view ("HD-2D"): the map screen drawn as a lit 3D diorama built every frame from the game's own
// RAM and video memory (map layout, tile pictures, terrain, unit sprites, camera), with the game's windows
// and menus drawn over it unchanged. Software-rendered; nothing is stored or shipped.
#ifndef MAP3D_H
#define MAP3D_H

#include <stdint.h>
#include "snes.h"

typedef struct Map3D Map3D;
typedef void (*Map3DJob)(void* ctx, int part, int parts);
typedef void (*Map3DParallel)(Map3DJob job, void* ctx, int parts, void* user);

typedef struct Map3DOptions {
  int pitch;     // camera angle above the ground, degrees (30-70)
  int zoom;      // 50-200 (% of the default distance)
  int dof;       // depth-of-field strength 0-100
  int bloom;     // glow 0-100
  int lighting;  // 0 flat, 1 sun and shadows
} Map3DOptions;

Map3D* map3d_create(void);
void map3d_free(Map3D* m);
// hook the PPU so each frame also produces the UI-only picture (windows, menus, cursor)
void map3d_attach(Map3D* m, Snes* snes);
void map3d_setEnabled(Map3D* m, int on);
void map3d_setOptions(Map3D* m, const Map3DOptions* o);
void map3d_getOptions(const Map3D* m, Map3DOptions* o);
// after a frame: draws the 3D map view into out (w x h, 0xAARRGGBB) and returns 1, or returns 0 when the
// screen is not the map (the normal picture should be shown). t = seconds, for water and sparkles.
int map3d_render(Map3D* m, uint32_t* out, int w, int h, double t);
// optional: lets the drawing use several threads. run(job, ctx, parts, user) must call job(ctx, i, parts) for
// every i in 0..parts-1 (in any order, at the same time if it likes) and return when all have finished.
void map3d_setParallel(Map3D* m, Map3DParallel run, void* user, int parts);

#endif
