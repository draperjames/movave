/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception */
/* Draw one controller-mode LCD frame with the firmware's own painter.
 *
 * stdin:  transport slot mode page pages muted soloed channel flags octave
 *         then eleven lines, each a text field as hex bytes ("-" if empty)
 * stdout: 240 x 240 RGB565 pixels, row-major, little-endian
 *
 * LCD_EXCERPT names the file scripts/extract-lcd.py copied from screen.c. */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "schwung_remote.h"

unsigned schwung_remote_armed(void) { return 1; }

#include LCD_EXCERPT

static unsigned field(void)
{
    int value;
    if (scanf("%d", &value) != 1) exit(2);
    return (unsigned)value;
}

int main(void)
{
    struct schwung_remote_view *v = &remote_frame;
    v->transport = (uint8_t)field(); v->slot = (uint8_t)field(); v->mode = (uint8_t)field();
    v->page = (uint8_t)field(); v->pages = (uint8_t)field(); v->muted = (uint8_t)field();
    v->soloed = (uint8_t)field(); v->channel = (uint8_t)field(); v->flags = (uint8_t)field();
    v->octave = (int8_t)(int)field();
    for (unsigned i = 0; i < SCHWUNG_TEXT_ROWS; ++i) {
        char hex[2 * SCHWUNG_TEXT_BYTES + 2];
        if (scanf("%51s", hex) != 1) exit(2);
        size_t n = strcmp(hex, "-") ? strlen(hex) / 2 : 0;
        if (n >= SCHWUNG_TEXT_BYTES) exit(2);
        for (size_t j = 0; j < n; ++j) {
            unsigned byte;
            if (sscanf(hex + 2 * j, "%2x", &byte) != 1) exit(2);
            v->text[i][j] = (char)byte;
        }
        v->text[i][n] = 0;
    }
    /* Band by band, as draw_page paints the panel. */
    static uint16_t frame[FM1_SCREEN_WIDTH * FM1_SCREEN_HEIGHT];
    for (unsigned top = 0; top < FM1_SCREEN_HEIGHT; top += PAINT_ROWS) {
        paint_rendering = 1;
        paint_top = top;
        paint_x = 0;
        paint_end = FM1_SCREEN_WIDTH;
        paint_fill(0, 0, FM1_SCREEN_WIDTH, FM1_SCREEN_HEIGHT, BACK);
        draw_remote();
        memcpy(frame + top * FM1_SCREEN_WIDTH, paint_pixels, sizeof paint_pixels);
    }
    fwrite(frame, sizeof frame[0], FM1_SCREEN_WIDTH * FM1_SCREEN_HEIGHT, stdout);
    return 0;
}
