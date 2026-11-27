/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "schwung_remote.h"

static uint32_t time_ms;
static unsigned ready = 1U << FM1_MIDI_USB;
static unsigned blocked;
static unsigned pending;

uint32_t fm1_millis(void) { return time_ms; }
unsigned fm1_midi_ready_ports(void) { return ready; }
void fm1_control_request(void) {}
int fm1_midi_send_port(unsigned port, const uint8_t *bytes, size_t count)
{
    if (!(ready & (1U << port))) return -1;
    if (blocked) return -2;
    printf("%s[%u", pending++ ? "," : "", port);
    for (size_t i = 0; i < count; ++i) printf(",%u", bytes[i]);
    putchar(']');
    return 0;
}

static const char *take(char **cursor)
{
    char *value = strtok_r(NULL, " \t\r\n", cursor);
    if (!value) exit(2);
    return value;
}

static unsigned take_unsigned(char **cursor)
{
    return (unsigned)strtoul(take(cursor), NULL, 10);
}

static void render(void)
{
    const struct schwung_remote_view *view = schwung_remote_view();
    if (!view) { fputs("null", stdout); return; }
    printf("{\"transport\":%u,\"slot\":%u,\"mode\":%u,\"page\":%u,\"pages\":%u,"
           "\"muted\":%u,\"soloed\":%u,\"channel\":%u,\"flags\":%u,\"octave\":%d,\"lcd\":[",
           view->transport, view->slot, view->mode, view->page, view->pages,
           view->muted, view->soloed, view->channel, view->flags, view->octave);
    for (unsigned i = 0; i < SCHWUNG_TEXT_ROWS; ++i) {
        printf("%s\"", i ? "," : "");
        for (const unsigned char *p = (const unsigned char *)view->text[i]; *p; ++p) {
            if (*p < 32) printf("\\u%04x", *p);
            else {
                if (*p == '"' || *p == '\\') putchar('\\');
                putchar(*p);
            }
        }
        putchar('"');
    }
    fputs("],\"pads\":[", stdout);
    for (unsigned i = 0; i < 16; ++i) printf("%s%u", i ? "," : "", (unsigned)schwung_remote_pad(i));
    fputs("]}", stdout);
}

int main(void)
{
    char line[512];
    while (fgets(line, sizeof line, stdin)) {
        char *cursor = NULL;
        const char *verb = strtok_r(line, " \t\r\n", &cursor);
        if (!verb) continue;
        pending = 0;
        fputs("{\"midi\":[", stdout);
        if (!strcmp(verb, "arm")) schwung_remote_arm(take_unsigned(&cursor));
        else if (!strcmp(verb, "advance")) { time_ms += take_unsigned(&cursor); schwung_remote_poll(); }
        else if (!strcmp(verb, "wait")) time_ms += take_unsigned(&cursor);
        else if (!strcmp(verb, "event")) {
            unsigned kind = take_unsigned(&cursor), id = take_unsigned(&cursor);
            schwung_remote_event(kind, id, (int)strtol(take(&cursor), NULL, 10));
        } else if (!strcmp(verb, "input")) {
            unsigned port = take_unsigned(&cursor), count = take_unsigned(&cursor);
            uint8_t bytes[128];
            if (count > sizeof bytes) exit(2);
            for (unsigned i = 0; i < count; ++i) bytes[i] = (uint8_t)take_unsigned(&cursor);
            schwung_remote_receive(port, bytes, count);
        } else if (!strcmp(verb, "ready")) ready = take_unsigned(&cursor);
        else if (!strcmp(verb, "blocked")) blocked = take_unsigned(&cursor);
        else exit(2);
        fputs("],\"state\":", stdout);
        render();
        puts("}");
        fflush(stdout);
    }
}
