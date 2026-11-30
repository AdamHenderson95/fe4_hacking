"""The kit's scene player: custom openings (editor 2.0).

A small engine the build puts into the ROM.  It plays a list of commands (bytecode) frame by frame from the
game's own mode machine, so the game's NMI does the hardware work (registers from the direct-page shadows,
palettes from the buffer at $0100, sprites from the buffer at $1C00, joypad into $E4/$E8).

How it fits in (traced in lsrun; see ROM_MAP "Custom openings"):
  * The game's state machine: $0300 = mode, $0302 = step, $0304 = sub-step.  Each NMI, `$80:9BA9` calls the
    routine of step $0302 and of mode $0300 from the table at `$80:9B01` (3-byte pointers).  Steps $1C-$1F
    point at `$9F:FACC` (zeros) and nothing uses them: the player is step $1C.
  * NMI handler `$80:F560` ($00D3; mode 4's) does the standard uploads and calls `$80:9BA9`; main-loop handler
    `$80:9D4F` ($00D7) runs the decompression queue (`$80:A5E9`).
  * The intro (after power-on and the Nintendo screen; also after a reset / game over) starts at `$80:C0B6`,
    which the fade task `$82:8364` reaches through `$0ECF`.  `$80:C0BC` is the same with "go straight to the
    title" ($7F:D8B9 = 1).  A custom intro replaces `$80:C0B6` with a jump to the player; the end (or Start) goes
    to `$80:C0BC`.
  * New game: the title menu's New Game choice sets sub-step $1C (table `$91:D899`, entry 4) = the Jugdral
    chronology, then sub-step $22 -> $29 runs the world-map narration script of chapter 0 (`$8D:FC56` entry 0,
    `$8D:FC70`).  Its op $4F enters the world map, its op $50 (`$91:CC31`) ends: $0ECF = `$80:F2BE` (chapter
    title card), $033F = 2, task `$82:8364`.  A custom new-game opening replaces narration script 0 with
    `45 <start> FD FF FF` (CALL_ASM); the end does what op $50 does.

Commands (the editor compiles scenes into these):
  00                 end
  01 n16             wait n frames
  02 11 bytes        registers: $74 BGMODE, $76 BG1SC, $77 BG2SC, $78 BG3SC, $7A BG12NBA, $7B BG34NBA, $96 TM,
                     $97 TS, $9A CGWSEL, $9B CGADSUB, $71 OBSEL
  03 src24 vram16 size16   decompress src to $7F:0000 (the game's queue, main loop), then copy size bytes
                     to VRAM (word address vram); more than 2 KB copies with the screen blanked, 16 KB a frame
  04 first8 count8 src24   colours count from src into the palette buffer from colour first
  05 layer8 x16 y16  place a layer (0 BG1, 1 BG2): screen shows the layer from (x, y); stops its motion
  06 layer8 vx16 vy16 frames16   move it vx / vy pixels a frame (8.8 signed), frames (0 = for ever)
  07 target8 speed8  fade the screen's brightness (0-15) one step every speed frames
  08 song8           play a song ($04BA)
  09                 fade the music out
  0A target8 speed8  fade the caption (level 0-16) one step every speed frames
  0B src24           caption colours: 17 levels x 3 colours
  0C slot8 data24    start a sprite actor
  0D                 all actors off
  0E slot8           one actor off

Actor data: x16 y16 (screen, of the first frame's top left), vx16 vy16 (8.8), frames16 (movement time;
0 = still), nframes8, duration8 (frames each picture shows), flags8 (0), then nframes word offsets (from the
data's start) to frames: [pieces8] then pieces of 5 bytes: dx8 dy8 (signed) tile8 attr8 size8.
"""
from asm65816 import Asm

STEP = 0x1C
STEP_TABLE = 0x809B01
INTRO_HOOK = 0x80C0B6          # PHP; LDA #$0000  ->  JML intro
TO_TITLE = 0x80C0BC
TO_CHAPTER = 0x80F2BE
RTS_80 = 0x80C161              # an RTS in bank $80 (end of the $C155 handler)
NMI_HANDLER = 0xF560
MAIN_HANDLER = 0x9D4F
MAIN_STUB = 0x80FC00             # JSL main; JMP $9D4F  (sprites are drawn in the main loop: the NMI's
                               # $80:826E hides every sprite after the OAM copy)

# player state in WRAM, $7E:F800-$7E:FBFF (data bank $7E while the player runs)
ST = 0xF800
CTX, RUN, SP, WAIT = ST + 0, ST + 1, ST + 2, ST + 5           # SP: 3 bytes
LDST, LDVRAM, LDSIZE, LDOFF = ST + 7, ST + 8, ST + 10, ST + 12
BRT, BRS, BRC, BRON = ST + 0x10, ST + 0x11, ST + 0x12, ST + 0x13
CPL, CPT, CPS, CPC, CPON, CPTAB = ST + 0x14, ST + 0x15, ST + 0x16, ST + 0x17, ST + 0x18, ST + 0x19
START = ST + 0x1C                                               # script start (3 bytes)
LAY = ST + 0x20                # 2 layers x 16: x32 y32 vx16 vy16 frames16 on8
ACT = ST + 0x100               # 16 actors x 32: see below
NACT = 16
# actor: +0 on, +1 data24, +4 x32, +8 y32, +12 vx, +14 vy, +16 frames, +18 anim, +19 count, +20 nframes, +21 dur
CLEAR_END = ST + 0x300
BUF = 0x7F0100                 # decompression buffer (up to $7F00 bytes)


def code(base, scripts):
    """The player's code at base (SNES address in a $3x bank: the low 8 KB reads as WRAM).
    scripts: {'intro': addr24 or None, 'newgame': addr24 or None}.  Returns (bytes, labels)."""
    a = Asm(base)
    L = a.label

    def long_(mn, addr):
        a.op(mn, 'long', addr)

    # ------------------------------------------------------------------ entries
    # intro: in the main loop as the $00D7 handler (JMP ($00D7) with an RTS return on the stack)
    L('intro')
    a.op('php'); a.op('phb'); a.op('rep', '#8', 0x30)
    a.op('sep', '#8', 0x20); a.op('lda', '#', 0x80); a.op('sta', 'dp', 0x70); long_('sta', 0x002100)
    a.op('rep', '#8', 0x20)
    long_('jsl', 0x808231)                      # NMI off
    long_('jsl', 0x828006); long_('jsl', 0x81800A); long_('jsl', 0x82C006); long_('jsl', 0x82E073)
    a.op('ldx', '#', 0)
    a.op('jsr', 'abs', 'common')
    long_('jsl', 0x808223)                      # NMI on
    a.op('plb'); a.op('plp')
    a.op('jml', 'long', RTS_80)

    # new game: CALL_ASM from the narration script (16-bit registers; in the NMI)
    L('newgame')
    a.op('php'); a.op('phb'); a.op('rep', '#8', 0x30)
    long_('jsl', 0x82C006); long_('jsl', 0x82E073)
    a.op('stz', 'abs', 0x171A)                  # no scene running (the fade task waits on bit 4)
    a.op('ldx', '#', 1)
    a.op('jsr', 'abs', 'common')
    a.op('plb'); a.op('plp')
    a.op('rtl')

    # common set-up: X = context (0 intro, 1 new game)
    L('common')
    a.op('phb')
    a.op('pea', 'abs', 0x7E7E); a.op('plb'); a.op('plb')
    a.op('phx')
    a.op('ldx', '#', 0)
    L('clr')
    a.op('stz', 'abs,x', ST)
    a.op('inx'); a.op('inx')
    a.op('cpx', '#', CLEAR_END - ST)
    a.op('bcc', 'rel', 'clr')
    a.op('pla')
    a.op('sep', '#8', 0x20); a.op('sta', 'abs', CTX); a.op('lda', '#', 1); a.op('sta', 'abs', RUN)
    a.op('rep', '#8', 0x20)
    a.op('lda', 'abs', CTX); a.op('and', '#', 0x00FF)
    a.op('beq', 'rel', 'c_intro')
    a.op('lda', '#', (scripts.get('newgame') or 0) & 0xFFFF); a.op('sta', 'abs', SP)
    a.op('lda', '#', (scripts.get('newgame') or 0) >> 16); a.op('bra', 'rel', 'c_bank')
    L('c_intro')
    a.op('lda', '#', (scripts.get('intro') or 0) & 0xFFFF); a.op('sta', 'abs', SP)
    a.op('lda', '#', (scripts.get('intro') or 0) >> 16)
    L('c_bank')
    a.op('sep', '#8', 0x20); a.op('sta', 'abs', SP + 2); a.op('rep', '#8', 0x20)
    # registers: no mosaic, windows, colour math off, scrolls 0
    for d in (0x75, 0x7D, 0x8F, 0x91, 0x93, 0x98, 0x7F, 0x81, 0x83, 0x85, 0x87, 0x89):
        a.op('stz', 'dp', d)
    a.op('sep', '#8', 0x20)
    a.op('stz', 'dp', 0x95); a.op('stz', 'dp', 0x9A); a.op('stz', 'dp', 0x9B); a.op('stz', 'dp', 0xA0)
    a.op('lda', '#', 0x20); a.op('sta', 'dp', 0x9D); a.op('lda', '#', 0x40); a.op('sta', 'dp', 0x9E)
    a.op('lda', '#', 0x80); a.op('sta', 'dp', 0x9F)
    a.op('rep', '#8', 0x20)
    a.op('jsr', 'abs', 'oam_hide')
    a.op('lda', '#', NMI_HANDLER); a.op('sta', 'dp', 0xD3)
    a.op('lda', '#', MAIN_STUB & 0xFFFF); a.op('sta', 'dp', 0xD7)
    a.op('stz', 'abs', 0x0300); a.op('lda', '#', STEP); a.op('sta', 'abs', 0x0302); a.op('stz', 'abs', 0x0304)
    a.op('plb')
    a.op('rts')

    # ------------------------------------------------------------------ the step (every NMI)
    L('step')
    a.op('phb'); a.op('php'); a.op('rep', '#8', 0x30)
    a.op('pea', 'abs', 0x7E7E); a.op('plb'); a.op('plb')
    a.op('lda', 'abs', RUN); a.op('and', '#', 0x00FF); a.op('cmp', '#', 1)
    a.op('bne', 'far', 'step_out')
    a.op('lda', 'dp', 0xE8); a.op('bit', '#', 0x1000)          # Start: skip
    a.op('beq', 'rel', 'no_skip')
    a.op('jsr', 'abs', 'finish')
    a.op('bra', 'far', 'step_out')
    L('no_skip')
    a.op('jsr', 'abs', 'loader')
    a.op('php')
    a.op('jsr', 'abs', 'bright')
    a.op('jsr', 'abs', 'caption')
    a.op('jsr', 'abs', 'layers')
    a.op('plp')
    a.op('bcs', 'rel', 'step_out')                              # still loading
    a.op('jsr', 'abs', 'interp')
    L('step_out')
    a.op('plp'); a.op('plb'); a.op('rtl')

    # ------------------------------------------------------------------ main loop: sprites
    L('main')
    a.op('phb'); a.op('php'); a.op('rep', '#8', 0x30)
    a.op('pea', 'abs', 0x7E7E); a.op('plb'); a.op('plb')
    a.op('lda', 'abs', RUN); a.op('and', '#', 0x00FF); a.op('cmp', '#', 1)
    a.op('bne', 'rel', 'mn_out')
    a.op('jsr', 'abs', 'actors')
    L('mn_out')
    a.op('plp'); a.op('plb'); a.op('rtl')

    # ------------------------------------------------------------------ finish: to the title or the chapter
    L('finish')
    a.op('sep', '#8', 0x20); a.op('lda', '#', 2); a.op('sta', 'abs', RUN); a.op('rep', '#8', 0x20)
    a.op('jsr', 'abs', 'actors_off')
    a.op('stz', 'abs', 0x0302)
    a.op('lda', '#', 0x00E0); long_('jsl', 0x808FA3)          # fade the music out
    a.op('lda', 'abs', CTX); a.op('and', '#', 0x00FF)
    a.op('beq', 'rel', 'f_title')
    a.op('lda', '#', TO_CHAPTER & 0xFFFF); a.op('bra', 'rel', 'f_go')
    L('f_title')
    a.op('lda', '#', TO_TITLE & 0xFFFF)
    L('f_go')
    a.op('sta', 'abs', 0x0ECF)
    a.op('lda', '#', 2); a.op('sta', 'abs', 0x033F)
    a.op('lda', '#', 0x8200); a.op('sta', 'dp', 0x63)
    a.op('lda', '#', 0x8364); a.op('sta', 'dp', 0x62)
    long_('jsl', 0x82801C)
    a.op('rts')

    # ------------------------------------------------------------------ loader: carry set = busy
    L('loader')
    a.op('lda', 'abs', LDST); a.op('and', '#', 0x00FF)
    a.op('bne', 'rel', 'ld_busy')
    a.op('clc'); a.op('rts')
    L('ld_busy')
    a.op('cmp', '#', 1); a.op('bne', 'rel', 'ld_dma')
    a.op('lda', 'abs', 0x0448); a.op('and', '#', 0x00FF)       # decompression still queued
    a.op('beq', 'rel', 'ld_dec_done')
    a.op('sec'); a.op('rts')
    L('ld_dec_done')
    a.op('sep', '#8', 0x20); a.op('lda', '#', 2); a.op('sta', 'abs', LDST); a.op('rep', '#8', 0x20)
    a.op('stz', 'abs', LDOFF)
    L('ld_dma')
    a.op('lda', 'abs', LDSIZE); a.op('cmp', '#', 0x0801)
    a.op('bcc', 'rel', 'ld_small')
    a.op('sep', '#8', 0x20); a.op('lda', '#', 0x80); a.op('sta', 'dp', 0x70); long_('sta', 0x002100)
    a.op('stz', 'abs', BRON)
    a.op('rep', '#8', 0x20)
    L('ld_small')
    # chunk = min(size - off, $4000)
    a.op('lda', 'abs', LDSIZE); a.op('sec'); a.op('sbc', 'abs', LDOFF)
    a.op('cmp', '#', 0x4000); a.op('bcc', 'rel', 'ld_n'); a.op('lda', '#', 0x4000)
    L('ld_n')
    long_('sta', 0x004305)                      # size
    a.op('lda', 'abs', LDOFF); a.op('clc'); a.op('adc', '#', BUF & 0xFFFF); long_('sta', 0x004302)   # source
    a.op('lda', 'abs', LDOFF); a.op('lsr'); a.op('clc'); a.op('adc', 'abs', LDVRAM)
    long_('sta', 0x002116)                      # VRAM word address
    a.op('sep', '#8', 0x20)
    a.op('lda', '#', 0x80); long_('sta', 0x002115)
    a.op('lda', '#', 0x01); long_('sta', 0x004300)          # 2 registers, write once
    a.op('lda', '#', 0x18); long_('sta', 0x004301)          # $2118
    a.op('lda', '#', BUF >> 16); long_('sta', 0x004304)
    a.op('lda', '#', 0x01); long_('sta', 0x00420B)
    a.op('rep', '#8', 0x20)
    a.op('lda', 'abs', LDOFF); a.op('clc'); a.op('adc', '#', 0x4000); a.op('sta', 'abs', LDOFF)
    a.op('cmp', 'abs', LDSIZE); a.op('bcc', 'rel', 'ld_more')
    a.op('sep', '#8', 0x20); a.op('stz', 'abs', LDST); a.op('rep', '#8', 0x20)
    a.op('clc'); a.op('rts')
    L('ld_more')
    a.op('sec'); a.op('rts')

    # ------------------------------------------------------------------ brightness
    L('bright')
    a.op('sep', '#8', 0x20)
    a.op('lda', 'abs', BRON); a.op('beq', 'rel', 'b_out')
    a.op('dec', 'abs', BRC); a.op('bne', 'rel', 'b_out')
    a.op('lda', 'abs', BRS); a.op('sta', 'abs', BRC)
    a.op('lda', 'dp', 0x70); a.op('and', '#', 0x0F)
    a.op('cmp', 'abs', BRT); a.op('beq', 'rel', 'b_done')
    a.op('bcc', 'rel', 'b_up')
    a.op('dec'); a.op('bra', 'rel', 'b_set')
    L('b_up'); a.op('inc')
    L('b_set'); a.op('sta', 'dp', 0x70)
    a.op('cmp', 'abs', BRT); a.op('bne', 'rel', 'b_out')
    L('b_done'); a.op('stz', 'abs', BRON)
    L('b_out'); a.op('rep', '#8', 0x20); a.op('rts')

    # ------------------------------------------------------------------ caption level -> colours 1-3
    L('caption')
    a.op('sep', '#8', 0x20)
    a.op('lda', 'abs', CPON); a.op('beq', 'rel', 'cp_out')
    a.op('dec', 'abs', CPC); a.op('bne', 'rel', 'cp_out')
    a.op('lda', 'abs', CPS); a.op('sta', 'abs', CPC)
    a.op('lda', 'abs', CPL)
    a.op('cmp', 'abs', CPT); a.op('beq', 'rel', 'cp_done')
    a.op('bcc', 'rel', 'cp_up')
    a.op('dec'); a.op('bra', 'rel', 'cp_set')
    L('cp_up'); a.op('inc')
    L('cp_set'); a.op('sta', 'abs', CPL)
    a.op('rep', '#8', 0x20); a.op('jsr', 'abs', 'cap_colours'); a.op('sep', '#8', 0x20)
    a.op('lda', 'abs', CPL); a.op('cmp', 'abs', CPT); a.op('bne', 'rel', 'cp_out')
    L('cp_done'); a.op('stz', 'abs', CPON)
    L('cp_out'); a.op('rep', '#8', 0x20); a.op('rts')

    L('cap_colours')                            # colours 1-3 = table[level]; level 0 hides BG3
    a.op('sep', '#8', 0x20); a.op('lda', '#', 0x04)
    a.op('ldx', 'abs', CPL - 1)                 # X high byte = level
    a.op('cpx', '#', 0x0100); a.op('bcs', 'rel', 'cc_on')
    a.op('trb', 'dp', 0x96); a.op('bra', 'rel', 'cc_tm')
    L('cc_on'); a.op('tsb', 'dp', 0x96)
    L('cc_tm'); a.op('rep', '#8', 0x20)
    a.op('lda', 'abs', CPTAB); a.op('sta', 'dp', 0x08)
    a.op('lda', 'abs', CPTAB + 1); a.op('sta', 'dp', 0x09)
    a.op('lda', 'abs', CPL); a.op('and', '#', 0x00FF)
    a.op('sta', 'dp', 0x24); a.op('asl'); a.op('clc'); a.op('adc', 'dp', 0x24); a.op('asl')     # x6
    a.op('tay')
    a.op('lda', 'dp_ind_long,y', 0x08); a.op('sta', 'abs', 0x0102); a.op('iny'); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x08); a.op('sta', 'abs', 0x0104); a.op('iny'); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x08); a.op('sta', 'abs', 0x0106)
    a.op('rts')

    # ------------------------------------------------------------------ layers: motion and scroll shadows
    L('layers')
    for i, (hs, vs) in enumerate(((0x7F, 0x81), (0x83, 0x85))):
        b = LAY + 16 * i
        skip = 'ly%d_stay' % i
        a.op('lda', 'abs', b + 14); a.op('and', '#', 0x00FF); a.op('beq', 'rel', skip)
        for p, v in ((b, b + 8), (b + 4, b + 10)):
            a.op('lda', 'abs', v); a.op('clc'); a.op('adc', 'abs', p); a.op('sta', 'abs', p)
            a.op('lda', 'abs', v); a.op('bmi', 'rel', 'ly%d_n%d' % (i, p))
            a.op('lda', '#', 0); a.op('bra', 'rel', 'ly%d_h%d' % (i, p))
            L('ly%d_n%d' % (i, p)); a.op('lda', '#', 0xFFFF)
            L('ly%d_h%d' % (i, p)); a.op('adc', 'abs', p + 2); a.op('sta', 'abs', p + 2)
        a.op('lda', 'abs', b + 12); a.op('beq', 'rel', skip)       # 0 = for ever
        a.op('dec', 'abs', b + 12); a.op('bne', 'rel', skip)
        a.op('sep', '#8', 0x20); a.op('stz', 'abs', b + 14); a.op('rep', '#8', 0x20)
        L(skip)
        a.op('lda', 'abs', b + 1); a.op('sta', 'dp', hs)
        a.op('lda', 'abs', b + 5); a.op('sta', 'dp', vs)
    a.op('rts')

    # ------------------------------------------------------------------ sprites
    L('oam_hide')                               # every sprite below the screen
    a.op('ldx', '#', 0)
    a.op('sep', '#8', 0x20); a.op('lda', '#', 0xF0)
    L('oh_loop')
    a.op('sta', 'abs,x', 0x1C01)
    a.op('inx'); a.op('inx'); a.op('inx'); a.op('inx')
    a.op('cpx', '#', 0x200); a.op('bcc', 'rel', 'oh_loop')
    a.op('rep', '#8', 0x20)
    a.op('rts')

    L('actors_off')
    a.op('ldx', '#', 0)
    L('ao_loop')
    a.op('stz', 'abs,x', ACT)
    a.op('txa'); a.op('clc'); a.op('adc', '#', 32); a.op('tax')
    a.op('cpx', '#', 32 * NACT); a.op('bcc', 'rel', 'ao_loop')
    a.op('jsr', 'abs', 'oam_hide')
    a.op('rts')

    # DP use: $00 next OAM index*4, $02 OAM index, $04-$06 data ptr, $07 high bits, $08 actor x, $0A actor y,
    # $24 pieces left, $26 sx, $28 sy (the NMI handler $80:F560 saves $00-$0B and $24-$29)
    L('actors')
    a.op('stz', 'dp', 0x00); a.op('stz', 'dp', 0x02)
    a.op('ldx', '#', 0)
    L('ac_loop')
    a.op('lda', 'abs,x', ACT); a.op('and', '#', 0x00FF)
    a.op('bne', 'rel', 'ac_on')
    a.op('brl', 'brl', 'ac_next')
    L('ac_on')
    # motion
    a.op('lda', 'abs,x', ACT + 16); a.op('beq', 'rel', 'ac_still')
    a.op('dec'); a.op('sta', 'abs,x', ACT + 16)
    for p, v in ((4, 12), (8, 14)):
        a.op('lda', 'abs,x', ACT + v); a.op('clc'); a.op('adc', 'abs,x', ACT + p); a.op('sta', 'abs,x', ACT + p)
        a.op('lda', 'abs,x', ACT + v); a.op('bmi', 'rel', 'ac_n%d' % p)
        a.op('lda', '#', 0); a.op('bra', 'rel', 'ac_h%d' % p)
        L('ac_n%d' % p); a.op('lda', '#', 0xFFFF)
        L('ac_h%d' % p); a.op('adc', 'abs,x', ACT + p + 2); a.op('sta', 'abs,x', ACT + p + 2)
    L('ac_still')
    # animation
    a.op('sep', '#8', 0x20)
    a.op('dec', 'abs,x', ACT + 19); a.op('bne', 'rel', 'ac_same')
    a.op('lda', 'abs,x', ACT + 21); a.op('sta', 'abs,x', ACT + 19)
    a.op('lda', 'abs,x', ACT + 18); a.op('inc'); a.op('cmp', 'abs,x', ACT + 20)
    a.op('bcc', 'rel', 'ac_fr'); a.op('lda', '#', 0)
    L('ac_fr'); a.op('sta', 'abs,x', ACT + 18)
    L('ac_same')
    a.op('rep', '#8', 0x20)
    # frame pointer: data + word[data + 13 + 2*anim]
    a.op('lda', 'abs,x', ACT + 1); a.op('sta', 'dp', 0x04)
    a.op('lda', 'abs,x', ACT + 2); a.op('sta', 'dp', 0x05)
    a.op('lda', 'abs,x', ACT + 18); a.op('and', '#', 0x00FF); a.op('asl'); a.op('clc'); a.op('adc', '#', 13)
    a.op('tay'); a.op('lda', 'dp_ind_long,y', 0x04)
    a.op('clc'); a.op('adc', 'dp', 0x04); a.op('sta', 'dp', 0x04)
    a.op('lda', 'abs,x', ACT + 5); a.op('sta', 'dp', 0x08)
    a.op('lda', 'abs,x', ACT + 9); a.op('sta', 'dp', 0x0A)
    a.op('phx')
    a.op('ldy', '#', 0)
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('and', '#', 0x00FF); a.op('sta', 'dp', 0x24)  # pieces
    a.op('iny')
    L('pc_loop')
    a.op('lda', 'dp', 0x24); a.op('bne', 'rel', 'pc_go')
    a.op('brl', 'brl', 'pc_end')
    L('pc_go')
    a.op('dec', 'dp', 0x24)
    a.op('lda', 'dp', 0x02); a.op('cmp', '#', 128); a.op('bcc', 'rel', 'pc_room')
    a.op('brl', 'brl', 'pc_end')
    L('pc_room')
    # sx = x + (signed) dx
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('and', '#', 0x00FF); a.op('cmp', '#', 0x80)
    a.op('bcc', 'rel', 'pc_dxp'); a.op('ora', '#', 0xFF00)
    L('pc_dxp'); a.op('clc'); a.op('adc', 'dp', 0x08); a.op('sta', 'dp', 0x26)
    a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('and', '#', 0x00FF); a.op('cmp', '#', 0x80)
    a.op('bcc', 'rel', 'pc_dyp'); a.op('ora', '#', 0xFF00)
    L('pc_dyp'); a.op('clc'); a.op('adc', 'dp', 0x0A); a.op('sta', 'dp', 0x28)
    a.op('iny')
    # on screen?  -64 < sx < 256, -64 < sy < 224
    a.op('lda', 'dp', 0x26); a.op('clc'); a.op('adc', '#', 64); a.op('cmp', '#', 256 + 64)
    a.op('bcs', 'rel', 'pc_skip')
    a.op('lda', 'dp', 0x28); a.op('clc'); a.op('adc', '#', 64); a.op('cmp', '#', 224 + 64)
    a.op('bcs', 'rel', 'pc_skip')
    a.op('ldx', 'dp', 0x00)
    a.op('sep', '#8', 0x20)
    a.op('lda', 'dp', 0x26); a.op('sta', 'abs,x', 0x1C00)
    a.op('lda', 'dp', 0x28); a.op('sta', 'abs,x', 0x1C01)
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('sta', 'abs,x', 0x1C02); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('sta', 'abs,x', 0x1C03); a.op('iny')
    # high table: x bit 8 and size
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('and', '#', 1); a.op('asl'); a.op('sta', 'dp', 0x07)
    a.op('lda', 'dp', 0x27); a.op('and', '#', 1); a.op('ora', 'dp', 0x07); a.op('sta', 'dp', 0x07)  # bits 0-1
    a.op('iny')
    a.op('lda', 'dp', 0x02); a.op('and', '#', 3); a.op('tax')
    L('hi_sh'); a.op('dex'); a.op('bmi', 'rel', 'hi_put')
    a.op('asl', 'dp', 0x07); a.op('asl', 'dp', 0x07); a.op('bra', 'rel', 'hi_sh')
    L('hi_put')
    a.op('lda', 'dp', 0x02); a.op('lsr'); a.op('lsr')
    a.op('rep', '#8', 0x20); a.op('and', '#', 0x00FF); a.op('tax'); a.op('sep', '#8', 0x20)
    a.op('lda', 'abs,x', 0x1E00); a.op('ora', 'dp', 0x07); a.op('sta', 'abs,x', 0x1E00)
    a.op('inc', 'dp', 0x02)
    a.op('rep', '#8', 0x20)
    a.op('lda', 'dp', 0x00); a.op('clc'); a.op('adc', '#', 4); a.op('sta', 'dp', 0x00)
    a.op('brl', 'brl', 'pc_loop')
    L('pc_skip')
    a.op('iny'); a.op('iny'); a.op('iny')
    a.op('brl', 'brl', 'pc_loop')
    L('pc_end')
    a.op('plx')
    L('ac_next')
    a.op('txa'); a.op('clc'); a.op('adc', '#', 32); a.op('tax')
    a.op('cpx', '#', 32 * NACT); a.op('bcs', 'rel', 'ac_done')
    a.op('brl', 'brl', 'ac_loop')
    L('ac_done')
    a.op('rts')

    # ------------------------------------------------------------------ the command interpreter
    # DP $00-$02: script pointer while running; Y = offset
    L('interp')
    a.op('lda', 'abs', WAIT); a.op('beq', 'rel', 'in_run')
    a.op('dec', 'abs', WAIT); a.op('beq', 'rel', 'in_run')
    a.op('rts')
    L('in_run')
    a.op('lda', 'abs', SP); a.op('sta', 'dp', 0x00)
    a.op('lda', 'abs', SP + 1); a.op('sta', 'dp', 0x01)
    a.op('ldy', '#', 0)
    L('in_next')
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('and', '#', 0x00FF); a.op('iny')
    a.op('cmp', '#', 0x0F); a.op('bcc', 'rel', 'in_ok'); a.op('lda', '#', 0)   # unknown: end
    L('in_ok')
    a.op('asl'); a.op('tax')
    a.op('jmp', 'absx_ind', 'optable')
    L('in_save')                                # keep the pointer, stop for this frame
    a.op('tya'); a.op('clc'); a.op('adc', 'dp', 0x00); a.op('sta', 'abs', SP)
    a.op('rts')

    def arg8(dst=None):
        a.op('lda', 'dp_ind_long,y', 0x00); a.op('and', '#', 0x00FF); a.op('iny')

    def arg16():
        a.op('lda', 'dp_ind_long,y', 0x00); a.op('iny'); a.op('iny')

    L('op_end')
    a.op('jsr', 'abs', 'finish'); a.op('bra', 'rel', 'in_save')
    L('op_wait')
    arg16(); a.op('sta', 'abs', WAIT); a.op('bra', 'rel', 'in_save')
    L('op_regs')
    a.op('sep', '#8', 0x20)
    for d in (0x74, 0x76, 0x77, 0x78, 0x7A, 0x7B, 0x96, 0x97, 0x9A, 0x9B, 0x71):
        a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'dp', d); a.op('iny')
    a.op('rep', '#8', 0x20)
    a.op('bra', 'rel', 'in_next')
    L('op_load')
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'dp', 0x24); a.op('iny')   # src lo/hi (+ bank)
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'dp', 0x25); a.op('iny'); a.op('iny')
    arg16(); a.op('sta', 'abs', LDVRAM)
    arg16(); a.op('sta', 'abs', LDSIZE)
    a.op('lda', '#', BUF & 0xFFFF); a.op('sta', 'dp', 0x27); a.op('lda', '#', BUF >> 16); a.op('sta', 'dp', 0x29)
    a.op('sep', '#8', 0x20)
    a.op('lda', 'dp', 0x70); a.op('bpl', 'rel', 'lo_q')       # never decompress in the NMI
    a.op('lda', '#', 0); a.op('sta', 'dp', 0x70)
    L('lo_q')
    a.op('lda', '#', 1); a.op('sta', 'abs', LDST)
    a.op('rep', '#8', 0x20)
    a.op('phy'); long_('jsl', 0x80A637); a.op('ply')
    a.op('brl', 'brl', 'in_save')
    L('op_pal')
    arg8(); a.op('asl'); a.op('tax')                             # buffer offset
    arg8(); a.op('sta', 'dp', 0x0A)                              # count
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'dp', 0x04); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'dp', 0x05); a.op('iny'); a.op('iny')
    a.op('phy'); a.op('ldy', '#', 0)
    L('pal_loop')
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('sta', 'abs,x', 0x0100)
    a.op('iny'); a.op('iny'); a.op('inx'); a.op('inx')
    a.op('dec', 'dp', 0x0A); a.op('bne', 'rel', 'pal_loop')
    a.op('ply')
    a.op('brl', 'brl', 'in_next')
    L('op_scroll')
    arg8(); a.op('asl'); a.op('asl'); a.op('asl'); a.op('asl'); a.op('tax')
    for p in (0, 4):                            # x, y: 16.8 with a sign byte
        a.op('stz', 'abs,x', LAY + p)
        arg16(); a.op('sta', 'abs,x', LAY + p + 1)
        a.op('sep', '#8', 0x20); a.op('xba'); a.op('bpl', 'rel', 'sc_p%d' % p)
        a.op('lda', '#', 0xFF); a.op('bra', 'rel', 'sc_s%d' % p)
        L('sc_p%d' % p); a.op('lda', '#', 0)
        L('sc_s%d' % p); a.op('sta', 'abs,x', LAY + p + 3); a.op('rep', '#8', 0x20)
    a.op('sep', '#8', 0x20); a.op('stz', 'abs,x', LAY + 14); a.op('rep', '#8', 0x20)
    a.op('brl', 'brl', 'in_next')
    L('op_move')
    arg8(); a.op('asl'); a.op('asl'); a.op('asl'); a.op('asl'); a.op('tax')
    arg16(); a.op('sta', 'abs,x', LAY + 8)
    arg16(); a.op('sta', 'abs,x', LAY + 10)
    arg16(); a.op('sta', 'abs,x', LAY + 12)
    a.op('sep', '#8', 0x20); a.op('lda', '#', 1); a.op('sta', 'abs,x', LAY + 14); a.op('rep', '#8', 0x20)
    a.op('brl', 'brl', 'in_next')
    L('op_fade')
    a.op('sep', '#8', 0x20)
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'abs', BRT); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'abs', BRS); a.op('iny')
    a.op('lda', '#', 1); a.op('sta', 'abs', BRC); a.op('sta', 'abs', BRON)
    a.op('lda', 'dp', 0x70); a.op('bpl', 'rel', 'fd_ok'); a.op('lda', '#', 0); a.op('sta', 'dp', 0x70)
    L('fd_ok')
    a.op('rep', '#8', 0x20)
    a.op('brl', 'brl', 'in_next')
    L('op_song')
    arg8(); a.op('sta', 'abs', 0x04BA)
    a.op('brl', 'brl', 'in_next')
    L('op_mfade')
    a.op('phy'); a.op('lda', '#', 0x00E0); long_('jsl', 0x808FA3); a.op('ply')
    a.op('brl', 'brl', 'in_next')
    L('op_capfade')
    a.op('sep', '#8', 0x20)
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'abs', CPT); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'abs', CPS); a.op('iny')
    a.op('lda', '#', 1); a.op('sta', 'abs', CPC); a.op('sta', 'abs', CPON)
    a.op('rep', '#8', 0x20)
    a.op('brl', 'brl', 'in_next')
    L('op_cappal')
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'abs', CPTAB); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'abs', CPTAB + 1); a.op('iny'); a.op('iny')
    a.op('phy'); a.op('jsr', 'abs', 'cap_colours'); a.op('ply')
    a.op('brl', 'brl', 'in_next')
    L('op_actor')
    arg8(); a.op('asl'); a.op('asl'); a.op('asl'); a.op('asl'); a.op('asl'); a.op('tax')     # x32
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'abs,x', ACT + 1); a.op('sta', 'dp', 0x04); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x00); a.op('sta', 'abs,x', ACT + 2); a.op('sta', 'dp', 0x05); a.op('iny'); a.op('iny')
    a.op('phy')
    a.op('ldy', '#', 0)
    for off in (0, 2):                          # x, y -> 16.8 (+ sign byte)
        p = 4 if off == 0 else 8
        a.op('lda', 'dp_ind_long,y', 0x04); a.op('sta', 'abs,x', ACT + p + 1)
        a.op('sep', '#8', 0x20); a.op('stz', 'abs,x', ACT + p)
        a.op('xba'); a.op('bpl', 'rel', 'aa_p%d' % p); a.op('lda', '#', 0xFF); a.op('bra', 'rel', 'aa_s%d' % p)
        L('aa_p%d' % p); a.op('lda', '#', 0)
        L('aa_s%d' % p); a.op('sta', 'abs,x', ACT + p + 3); a.op('rep', '#8', 0x20)
        a.op('iny'); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('sta', 'abs,x', ACT + 12); a.op('iny'); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('sta', 'abs,x', ACT + 14); a.op('iny'); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('sta', 'abs,x', ACT + 16); a.op('iny'); a.op('iny')
    a.op('sep', '#8', 0x20)
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('sta', 'abs,x', ACT + 20); a.op('iny')
    a.op('lda', 'dp_ind_long,y', 0x04); a.op('sta', 'abs,x', ACT + 21); a.op('sta', 'abs,x', ACT + 19)
    a.op('stz', 'abs,x', ACT + 18)
    a.op('lda', '#', 1); a.op('sta', 'abs,x', ACT)
    a.op('rep', '#8', 0x20)
    a.op('ply')
    a.op('brl', 'brl', 'in_next')
    L('op_actoff')
    a.op('phy'); a.op('jsr', 'abs', 'actors_off'); a.op('ply')
    a.op('brl', 'brl', 'in_next')

    L('op_actor1off')
    arg8(); a.op('asl'); a.op('asl'); a.op('asl'); a.op('asl'); a.op('asl'); a.op('tax')
    a.op('sep', '#8', 0x20); a.op('stz', 'abs,x', ACT); a.op('rep', '#8', 0x20)
    a.op('brl', 'brl', 'in_next')

    L('optable')
    for lab in ('op_end', 'op_wait', 'op_regs', 'op_load', 'op_pal', 'op_scroll', 'op_move', 'op_fade', 'op_song',
                'op_mfade', 'op_capfade', 'op_cappal', 'op_actor', 'op_actoff', 'op_actor1off'):
        a.word((lab, 0))
    out = a.assemble()
    return out, dict(a.labels)
