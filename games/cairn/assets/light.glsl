// Light, cut into steps. A light's falloff is smooth; here its brightness is cut into a few levels, each breaking into the next
// through a dither, so a pool of light has edges made of pixels like everything it falls on. Only the brightness is stepped: the
// colour keeps its hue, so a warm light over a blue dusk does not fray into red and green dots. The dither is fixed to the world,
// not the screen, so it does not crawl as the camera moves.
//
// Two layers use it: the scene's `<Lighting>` (the dusk with every flame added into it, multiplied over the world) and the glow
// behind the world (the same flames, faint, added to the sky).
// params[0] is how many steps (5 or so). params[1] is the brightness below which there is nothing: the glow's floor, so the far
// edge of a faint light is cut off cleanly and does not dust the whole sky.

float dither(vec2 p) {
  int x = int(mod(p.x, 4.0));
  int y = int(mod(p.y, 4.0));
  int[16] m = int[16](0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5);
  return (float(m[x + y * 4]) + 0.5) / 16.0;
}

vec4 effect(vec2 uv) {
  // Read the map at the middle of the game pixel this is in, so a window larger than the game still shows square pixels.
  vec2 at = floor(place) + 0.5;
  vec4 c = texture(image, uvOf(at));
  float steps = max(2.0, params[0]);
  float bright = max(c.r, max(c.g, c.b));
  if (bright <= params[1]) return vec4(0.0, 0.0, 0.0, c.a);
  float stepped = floor(bright * steps + dither(floor(place))) / steps;
  return vec4(c.rgb * (stepped / bright), c.a);
}
