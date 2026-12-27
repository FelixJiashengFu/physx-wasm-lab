// MIT. This lab-specific wasm32 ABI is appended to Warp's generated C++.
// The actual force, contact, integration and seeding code lives in kernels.py.
// Build script replaces the delimited tokens with Warp's mangled symbol names.
#undef float
#undef int
using wp::vec3;
using wp::array_t;
using Grid = wp::launch_bounds_t<1>;
constexpr int capacity = 65536;
constexpr int max_bodies = 193;  // 192 dynamic boxes + floor
static vec3 x[capacity], v[capacity];
static vec3 extent[max_bodies], scratch_x[max_bodies], scratch_v[max_bodies];
static float inv[max_bodies];
static int neighbours[max_bodies * max_bodies];

#define EXPORT(key) extern "C" __attribute__((export_name(#key)))
EXPORT(positions) vec3* positions() { return x; }
EXPORT(velocities) vec3* velocities() { return v; }
EXPORT(extents) vec3* extents() { return extent; }
EXPORT(inverseMass) float* inverse_mass() { return inv; }
EXPORT(maxStars) int max_stars() { return capacity; }
EXPORT(maxBodies) int body_limit() { return max_bodies; }

EXPORT(step) void step(int n, int balls, float dt, float gravity, float restitution, float friction) {
    if (n < 1 || n > max_bodies) __builtin_trap();
    Grid grid{{unsigned(n)}, unsigned(n), 1};
    array_t<vec3> p(x, n), u(v, n), half(extent, n), tmp_x(scratch_x, n), tmp_v(scratch_v, n);
    array_t<float> mass(inv, n);
    array_t<int> pairs(neighbours, n * n);
    wp_args_@advance@ advance_args{p, u, mass, gravity, dt * 0.5f};
    wp_args_@find_pairs@ find_args{p, half, pairs, n};
    wp_args_@project@ forward{p, u, half, mass, pairs, n, balls, restitution, friction, tmp_x, tmp_v};
    wp_args_@project@ back{tmp_x, tmp_v, half, mass, pairs, n, balls, restitution, friction, p, u};
    for (int sub = 0; sub < 2; ++sub) {
        @advance@_cpu_forward(&grid, &advance_args);
        @find_pairs@_cpu_forward(&grid, &find_args);
        for (int pass = 0; pass < (balls ? 1 : 8); ++pass) {
            @project@_cpu_forward(&grid, &forward);
            @project@_cpu_forward(&grid, &back);
        }
    }
}

EXPORT(seed) void seed(int n, float ratio, float tilt, float ax, float az, float bx, float bz,
                       float vax, float vaz, float vbx, float vbz) {
    if (n < 2 || n > capacity) __builtin_trap();
    Grid grid{{unsigned(n)}, unsigned(n), 1};
    wp_args_@seed_disks@ args{{x, n}, {v, n}, n/2, ratio, tilt, vec3(ax, 0, az), vec3(bx, 0, bz),
                             vec3(vax, 0, vaz), vec3(vbx, 0, vbz)};
    @seed_disks@_cpu_forward(&grid, &args);
}

EXPORT(tide) void tide_step(int n, float ratio, float dt, float ax, float az, float bx, float bz,
                            float ax1, float az1, float bx1, float bz1) {
    if (n < 2 || n > capacity) __builtin_trap();
    Grid grid{{unsigned(n)}, unsigned(n), 1};
    wp_args_@tide@ args{{x, n}, {v, n}, ratio, dt, vec3(ax, 0, az), vec3(bx, 0, bz),
                        vec3(ax1, 0, az1), vec3(bx1, 0, bz1)};
    @tide@_cpu_forward(&grid, &args);
}
