// 像素坐标原点在左下角。按住鼠标拖动波纹中心。
void mainImage(out vec4 fragColor, in vec2 fragCoord)
{
    vec2 uv = (2.0 * fragCoord - iResolution.xy) / iResolution.y;
    if (iMouse.z > 0.0)
        uv -= (2.0 * iMouse.xy - iResolution.xy) / iResolution.y;

    float t = iTime * 0.45;
    float wave = uv.y + 0.26 * sin(3.0 * uv.x + t)
                      + 0.14 * sin(5.0 * uv.x - 1.7 * t);
    float band = 0.5 + 0.5 * cos(28.0 * wave - 2.0 * t);
    vec3 ink = vec3(0.04, 0.07, 0.14);
    vec3 dye = mix(vec3(0.22, 0.92, 0.75), vec3(0.72, 0.41, 0.98),
                   smoothstep(-1.0, 1.0, uv.x));
    float light = pow(band, 3.0) * exp(-1.6 * abs(wave));
    fragColor = vec4(mix(ink, dye, light), 1.0);
}
