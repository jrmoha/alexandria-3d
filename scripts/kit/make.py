"""Makes public/kit/*.glb, and a picture of them. Run it with: npm run kit

Each file is one part. Its meshes are named part/kind/version, where version is `detailed` or `simple`.
"""
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode = True
from parts import KIT  # noqa: E402
from picture import draw  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
FOLDER = ROOT / 'public' / 'kit'
PICTURE = ROOT / 'docs' / 'screenshots' / 'c2-kit.jpg'

FOLDER.mkdir(parents=True, exist_ok=True)
for old in FOLDER.glob('*.glb'):
    old.unlink()

total = 0
for part, (_paint, kinds) in KIT.items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    material = bpy.data.materials.new('kit')
    counts = []
    for kind, make in kinds.items():
        for version in ('detailed', 'simple'):
            thing = make(version == 'detailed').build(f'{part}/{kind}/{version}', material)
            counts.append(f'{kind} {version} {len(thing.data.polygons)}')
    path = FOLDER / f'{part}.glb'
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format='GLB', export_yup=True, export_apply=False, export_texcoords=False, export_normals=True,
        export_attributes=True, export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=True, export_materials='NONE',
        export_animations=False, export_cameras=False, export_lights=False,
    )
    total += path.stat().st_size
    print(f'KIT {part}: {path.stat().st_size / 1000:.0f} kB. Triangles: {", ".join(counts)}')
print(f'KIT together: {total / 1e6:.2f} MB')
draw(FOLDER, PICTURE, {part: paint for part, (paint, _kinds) in KIT.items()})
print(f'KIT picture: {PICTURE.relative_to(ROOT)}')
