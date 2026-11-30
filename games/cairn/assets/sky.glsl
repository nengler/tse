// The sky, and everything too far away to walk to, drawn afresh every frame: bands of dusk, stars, the moon, an aurora, three ranges
// of mountains that slide past at their own speeds, fog lying between them, and far snow. Nothing here is a picture: each pixel
// is worked out from where it is and what time it is. It is drawn in whole game pixels and in a few fixed colours, so it sits
// with the painted world in front of it.
//
// The layer is in the world, so `place - pixel` is where the camera is: that is all the parallax needs.
// params[0] is how many cairns are lit (0 to 4): each one lit brings the aurora out further.

float hash1(float n) {
  return fract(sin(n * 127.1) * 43758.5453);
}

float hash2(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise1(float x) {
  float i = floor(x);
  float f = fract(x);
  return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f));
}

float noise2(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), f.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm1(float x) {
  return noise1(x) * 0.55 + noise1(x * 2.3 + 11.0) * 0.3 + noise1(x * 5.1 + 3.0) * 0.15;
}

// The 4 x 4 ordered dither: a threshold from 0 to 1 for a pixel, so a blend between two colours is a pattern, not a gradient.
float dither(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int at = x + y * 4;
  int[16] m = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[at]) + 0.5) / 16.0;
}

vec3 rgb(int r, int g, int b) {
  return vec3(float(r), float(g), float(b)) / 255.0;
}

// The sky's own colours, from the top down to the glow at the horizon.
vec3 band(int i) {
  if (i <= 0) return rgb(16, 20, 58);
  if (i == 1) return rgb(24, 31, 80);
  if (i == 2) return rgb(34, 46, 104);
  if (i == 3) return rgb(48, 63, 128);
  if (i == 4) return rgb(68, 84, 152);
  if (i == 5) return rgb(98, 112, 172);
  if (i == 6) return rgb(140, 142, 188);
  return rgb(186, 164, 180);
}

// The top of a range of mountains at a place along it: sharp where `ridged` is 1, rolling where it is 0.
float ridge(float x, float ridged) {
  float n = fbm1(x);
  float sharp = 1.0 - abs(noise1(x * 1.7 + 5.0) * 2.0 - 1.0);
  return mix(n, n * 0.5 + sharp * 0.5, ridged);
}

vec4 effect(vec2 uv) {
  vec2 s = floor(pixel);
  vec2 cam = floor(place - pixel + 0.5);
  float lit = clamp(params[0], 0.0, 4.0);
  float t = dither(s);
  // How far the camera is above the bottom of the world: things far away sink as it climbs, the further the less.
  float climbed = 180.0 - cam.y;

  // The sky: eight bands, each breaking into the next through the dither.
  float down = clamp((s.y + climbed * 0.06 + 6.0) / 150.0, 0.0, 1.0);
  float at = down * 7.0;
  vec3 c = band(int(floor(at + t * 0.9)));

  // Stars, fewer towards the horizon, each twinkling in its own time.
  vec2 sp = s + floor(vec2(cam.x * 0.02, -climbed * 0.02));
  float star = hash2(sp);
  if (star > 0.9965 - 0.0015 * (1.0 - down) && s.y < 120.0) {
    float twinkle = sin(time * (1.0 + star * 40.0) + star * 900.0);
    if (twinkle > -0.6) c = twinkle > 0.5 ? rgb(238, 244, 255) : rgb(163, 179, 222);
  }

  // The moon: a disc with seas on it, and a ring of lighter sky round it.
  vec2 moon = vec2(232.0 - cam.x * 0.012, 34.0 + climbed * 0.03);
  float md = length(s - moon);
  if (md < 26.0 && md >= 13.0 && (26.0 - md) / 13.0 * 0.8 > t) c = band(int(floor(at + t * 0.9)) + 1);
  if (md < 13.0) {
    float sea = noise2((s - moon) * 0.22 + 7.0);
    c = sea > 0.62 ? rgb(201, 214, 242) : rgb(238, 244, 255);
    if (length(s - moon - vec2(4.0, 3.0)) > 13.5) c = rgb(201, 214, 242);
  }

  // The aurora: a curtain hanging from a line that wanders, in rays that drift along it. It is faint until a cairn is lit.
  float u = s.x + cam.x * 0.03;
  float hem = 62.0 + climbed * 0.05 + 16.0 * sin(u * 0.017 + time * 0.06) + 9.0 * sin(u * 0.043 - time * 0.045);
  float rays = noise2(vec2(u * 0.11 + time * 0.12, 3.0)) * 0.6 + noise2(vec2(u * 0.031 - time * 0.05, 9.0)) * 0.6;
  float above = hem - s.y;
  if (above > -2.0) {
    float curtain = exp(-max(above, 0.0) / (16.0 + rays * 22.0)) * rays * (0.35 + 0.22 * lit);
    if (above < 0.0) curtain *= 0.4;
    float level = curtain * 3.2 + (t - 0.5) * 0.8;
    if (level > 2.0) c = rgb(150, 245, 190);
    else if (level > 1.25) c = mix(c, rgb(95, 227, 161), 0.75);
    else if (level > 0.6) c = mix(c, above > 26.0 ? rgb(122, 95, 208) : rgb(63, 182, 168), 0.5);
  }

  // The far range: tall, sharp, snow down to a line that wanders, its faces lit from the left.
  {
    float x = s.x + cam.x * 0.06;
    float top = 96.0 - ridge(x * 0.011 + 3.0, 1.0) * 62.0 + climbed * 0.1;
    if (s.y >= top) {
      // Which way the slope faces is read further along the range the lower down the pixel is, so the line between a lit face
      // and a shadowed one runs down from each peak at a slant, as a spur does, and not straight down.
      float along = x + (s.y - top) * 0.7;
      float rising = ridge((along + 2.0) * 0.011 + 3.0, 1.0) - ridge((along - 2.0) * 0.011 + 3.0, 1.0);
      float snowline = 16.0 + noise1(x * 0.09) * 16.0;
      c = rising > 0.0 ? rgb(70, 86, 148) : rgb(56, 70, 130);
      if (s.y - top < snowline - t * 6.0) c = rising > 0.0 ? rgb(176, 190, 228) : rgb(118, 134, 190);
    }
  }

  // Fog lying in front of the far range, drifting.
  {
    float fog = noise2(vec2((s.x + cam.x * 0.1) * 0.012 + time * 0.012, s.y * 0.06)) * smoothstep(60.0, 120.0, s.y - climbed * 0.1);
    if (fog * 1.5 > t + 0.25) c = mix(c, rgb(104, 118, 178), 0.6);
  }

  // The middle range: lower and rounder, a little snow on its heads.
  {
    float x = s.x + cam.x * 0.14;
    float top = 128.0 - ridge(x * 0.017 + 40.0, 0.6) * 54.0 + climbed * 0.2;
    if (s.y >= top) {
      float along = x + (s.y - top) * 0.7;
      float rising = ridge((along + 2.0) * 0.017 + 40.0, 0.6) - ridge((along - 2.0) * 0.017 + 40.0, 0.6);
      c = rising > 0.0 ? rgb(46, 58, 112) : rgb(38, 48, 98);
      if (s.y - top < 5.0 + noise1(x * 0.13) * 7.0 - t * 4.0) c = rising > 0.0 ? rgb(126, 142, 196) : rgb(92, 106, 164);
    }
  }

  // More fog, thicker, in front of the middle range.
  {
    float fog = noise2(vec2((s.x + cam.x * 0.2) * 0.016 - time * 0.02, s.y * 0.08 + 20.0)) * smoothstep(96.0, 150.0, s.y - climbed * 0.2);
    if (fog * 1.7 > t + 0.2) c = mix(c, rgb(74, 88, 150), 0.7);
  }

  // The near range: dark hills with pines standing along their tops.
  {
    float x = s.x + cam.x * 0.3;
    float hill = 158.0 - fbm1(x * 0.012 + 80.0) * 46.0 + climbed * 0.42;
    float cell = floor(x / 7.0);
    float within = abs(mod(x, 7.0) - 3.0);
    float tall = 5.0 + hash1(cell) * 13.0;
    // A pine's outline: a point at the top, stepping wider every few pixels down.
    float up = tall - within * (tall / 3.5);
    float tree = hash1(cell + 50.0) > 0.25 ? max(0.0, up + mod(up, 3.0) * 0.6) : 0.0;
    if (s.y >= hill - tree) c = s.y < hill ? rgb(22, 30, 66) : rgb(27, 36, 76);
  }

  // Snow falling a long way off: one flake to a cell, in two depths.
  for (int layer = 0; layer < 2; layer++) {
    float size = layer == 0 ? 19.0 : 31.0;
    float speed = layer == 0 ? 9.0 : 16.0;
    vec2 q = s + cam * (layer == 0 ? 0.35 : 0.55) + vec2(time * speed * 0.45, -time * speed);
    vec2 cellAt = floor(q / size);
    vec2 flake = floor(vec2(hash2(cellAt), hash2(cellAt + 31.0)) * size);
    if (floor(mod(q, size)) == flake) c = layer == 0 ? rgb(163, 179, 222) : rgb(214, 224, 246);
  }

  return vec4(c, 1.0);
}
