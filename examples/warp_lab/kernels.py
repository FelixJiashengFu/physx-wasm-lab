"""PhysX Lab's Warp kernels. All writes are lane-local, including contact passes."""

import warp as wp


@wp.kernel
def advance(x: wp.array[wp.vec3], v: wp.array[wp.vec3], inv: wp.array[float], g: float, h: float):
    i = wp.tid()
    if inv[i] > 0.0:
        dv = wp.vec3(0.0, g * h, 0.0)
        x[i] = x[i] + (v[i] + 0.5 * dv) * h
        v[i] = v[i] + dv


@wp.kernel
def find_pairs(x: wp.array[wp.vec3], half: wp.array[wp.vec3], pairs: wp.array[int], n: int):
    # A row holds its count and at most n - 1 neighbours. Keep near contacts
    # through the Jacobi passes, including those opened by the first projection.
    i = wp.tid()
    base = i * n
    count = int(0)
    for j in range(n):
        if i != j:
            d = x[i] - x[j]
            r = half[i] + half[j]
            if (wp.abs(d[0]) < r[0] + 0.001 and wp.abs(d[1]) < r[1] + 0.001
                    and wp.abs(d[2]) < r[2] + 0.001):
                count += 1
                pairs[base + count] = j
    pairs[base] = count


@wp.kernel
def project(x: wp.array[wp.vec3], v: wp.array[wp.vec3], half: wp.array[wp.vec3],
            inv: wp.array[float], pairs: wp.array[int], n: int, balls: int, bounce: float, friction: float,
            out_x: wp.array[wp.vec3], out_v: wp.array[wp.vec3]):
    i = wp.tid()
    p, u = x[i], v[i]
    dx, dv = wp.vec3(), wp.vec3()
    if inv[i] > 0.0:
        for k in range(pairs[i * n]):
            j = pairs[i * n + k + 1]
            d = p - x[j]
            normal = wp.vec3()
            depth = float(0.0)
            if balls != 0 and inv[j] > 0.0:
                normal = wp.normalize(d)
                depth = half[i][0] + half[j][0] - wp.length(d)
            elif balls != 0:
                # Sphere against the closest point on the static slab.
                size = half[j]
                near = d - wp.vec3(wp.clamp(d[0], -size[0], size[0]),
                                   wp.clamp(d[1], -size[1], size[1]),
                                   wp.clamp(d[2], -size[2], size[2]))
                normal = wp.normalize(near)
                depth = half[i][0] - wp.length(near)
            else:
                # Translation-only boxes. Project along the least overlap.
                gap = half[i] + half[j] - wp.vec3(wp.abs(d[0]), wp.abs(d[1]), wp.abs(d[2]))
                axis = int(0)
                if gap[1] < gap[0]:
                    axis = 1
                if gap[2] < gap[axis]:
                    axis = 2
                depth = gap[axis]
                normal[axis] = wp.sign(d[axis])
            if depth >= -0.000001:
                weight = inv[i] / (inv[i] + inv[j])
                dx += normal * (weight * wp.max(0.0, depth))
                relative = u - v[j]
                vn = wp.dot(relative, normal)
                if vn < 0.0:
                    impulse = -(1.0 + bounce) * vn
                    tangent = relative - vn * normal
                    slip = wp.min(1.0, friction * impulse / wp.max(wp.length(tangent), 1.0e-8))
                    dv += weight * (impulse * normal - slip * tangent)
    out_x[i] = p + dx
    out_v[i] = u + dv


# A restricted tidal encounter. The two massive centres follow a prescribed
# parabolic orbit. Independent tracers feel both softened gravitational fields.
SOFT2 = wp.constant(0.12 * 0.12)


@wp.func
def attraction(d: wp.vec3, mu: float):
    r2 = wp.dot(d, d) + SOFT2
    return (mu / (r2 * wp.sqrt(r2))) * d


@wp.kernel
def seed_disks(x: wp.array[wp.vec3], v: wp.array[wp.vec3], split: int, ratio: float, tilt: float,
               a: wp.vec3, b: wp.vec3, va: wp.vec3, vb: wp.vec3):
    i = wp.tid()
    rng = wp.rand_init(1703, i)
    # A truncated, centrally concentrated disk. Each point starts with the
    # circular speed of its own softened central potential.
    radius = 0.04 + 1.16 * wp.randf(rng)
    angle = 6.28318530718 * wp.randf(rng)
    thickness = 0.024 * (wp.randf(rng) + wp.randf(rng) - 1.0)
    mu = float(1.0)
    centre, drift = a, va
    inc = float(0.0)
    if i >= split:
        mu = ratio
        centre, drift = b, vb
        inc = tilt
    c, s = wp.cos(angle), wp.sin(angle)
    ci, si = wp.cos(inc), wp.sin(inc)
    r2 = radius * radius + SOFT2
    speed = radius * wp.sqrt(mu / (r2 * wp.sqrt(r2)))
    x[i] = centre + wp.vec3(radius * c, radius * s * si + thickness * ci, radius * s * ci - thickness * si)
    v[i] = drift + speed * wp.vec3(-s, c * si, c * ci)


@wp.kernel
def tide(x: wp.array[wp.vec3], v: wp.array[wp.vec3], ratio: float, h: float,
         a: wp.vec3, b: wp.vec3, next_a: wp.vec3, next_b: wp.vec3):
    # Kick-drift-kick, evaluating the moving potential at both ends.
    i = wp.tid()
    p = x[i]
    mid_v = v[i] + (0.5 * h) * (attraction(a - p, 1.0) + attraction(b - p, ratio))
    q = p + h * mid_v
    x[i] = q
    v[i] = mid_v + (0.5 * h) * (attraction(next_a - q, 1.0) + attraction(next_b - q, ratio))
