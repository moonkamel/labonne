#!/bin/bash
# marines.sh <images x4> <pack> [aperçus] : couleur et relief des marines, armes, objets et bâtiments ; complète la liste du pack (après aliens.sh).
# REPRENDRE=1 : garde les images déjà faites
set -e; I=$1 P=$2 V=${3:-}; D=$(cd "$(dirname "$0")"; pwd); mkdir -p "$P/images"; touch "$P/liste.txt"
M=ns/materials/models
while read -r img nom chemins; do
  c= r=; for x in $chemins; do x=${x//%/ }; c="$c|$M/$x"; r="$r|$M/${x}_nsr"; done # % : espace dans le nom d'origine
  grep -v "^$nom\(_nsr\)\?\.[jp][pn]g|" "$P/liste.txt" > "$P/liste.tmp" || true; mv "$P/liste.tmp" "$P/liste.txt"
  echo "$nom.jpg$c" >> "$P/liste.txt"; echo "${nom}_nsr.png$r" >> "$P/liste.txt"
  echo "$img $nom"
done <<'L' | xargs -P4 -L1 bash -c '[ -n "$REPRENDRE" ] && [ -s '"$P"'/images/$1_nsr.png ] || OMP_NUM_THREADS=1 python3 '"$D"'/metal.py '"$I"'/$0.jpg '"$P"'/images/$1.jpg '"$P"'/images/$1_nsr.png '"${V:+$V/\$1.png}"' | sed "s/^/$1 /"'
ed9c5e6e3a4fb8e2 bat-armory-bld_armory01_2 b_armory/bld_armory01_2
41e19f181ddaa99e bat-armory-bld_armory02_2 b_armory/bld_armory02_2
744cbbf0f7faa87d bat-armslab-bld_armory01 b_armslab/bld_armory01
1511af8903831b8c bat-armslab-bld_armory02 b_armslab/bld_armory02
11391dba4e94df10 bat-chemlab-bld_turretfact1 b_chemlab/bld_turretfact1 b_turretfactory/bld_turretfact1
16631e19a9f4f8aa bat-chemlab-bld_turretfact2 b_chemlab/bld_turretfact2 b_turretfactory/bld_turretfact2
fdfc537d33f3af46 marine-soldat b_commandstation/Marine_final player/commander/commander/Marine_final player/soldier/soldier/Marine_final
b812d9ae97e2ffa7 bat-commandstation-bld_comconsole b_commandstation/bld_comconsole
fc5ef7ea9434e00b bat-infportal-infantry_gate b_infportal/infantry_gate
e20281d96309ce22 bat-observatory-ns_observationtowert b_observatory/NS_observationtowerT
6499281ca96e4936 bat-phasegate-phase_gatet b_phasegate/phase_gateT
d3b026e77154f478 bat-prototypelab-bld_prototype1 b_prototypelab/bld_prototype1
18c9abaf390934ea bat-prototypelab-bld_prototype2 b_prototypelab/bld_prototype2
e1be17f634353502 bat-prototypelab-bld_prototype3 b_prototypelab/bld_prototype3
cfefb1ddbd10d46e bat-resource_nozzle-bld_nozzle b_resource_nozzle/bld_nozzle
b80c3e6fb6a77765 bat-resourcetower-bld_resrctower1 b_resourcetower/bld_resrctower1
1d4a10716a537cee bat-resourcetower-bld_resrctower2 b_resourcetower/bld_resrctower2
261c9fde94419e1f bat-sentry-turret_sentry1 b_sentry/turret_sentry1
ee897c5cbbc0cddc bat-sentry-turret_sentry2 b_sentry/turret_sentry2
262f7d92cb7748d7 bat-siege-turret_siege1 b_siege/turret_siege1
7533339ff557fc7f bat-siege-turret_siege2 b_siege/turret_siege2
5d71a690a4b6881e grenade-nade grenade/nade w_grenade/nade
8b4a75f0a09b74f2 p_gg-p_gl_tex p_gg/p_gl_tex w_gg/p_gl_tex
deac55bc87fabe8c p_gr-bodyn p_gr/BodyN v_gr/BodyN v_gr_hv/BodyN w_gr/BodyN
8c8a97b316f4ac40 p_gr-fuze p_gr/Fuze w_gr/Fuze
9bf70a279e235cbd p_hg-pistol_small p_hg/pistol_small w_hg/pistol_small
4fa0de936f2978b7 p_hmg-p_hmg p_hmg/p_hmg
95d38a5db0f651fe p_kn-knife p_kn/knife
81e671b321b35a0e p_mg-p_mg p_mg/p_mg
b8ee6700f08dab93 p_mine-mine1 p_mine/mine1 w_mine/mine1 w_mine2/mine1
a030ca84c9fea750 p_mine-mine2 p_mine/mine2 w_mine/mine2 w_mine2/mine2
95280abe1806c62a p_pistol-pistol_small p_pistol/pistol_small
c48d1ccf267fe93f p_sg-sg p_sg/sg w_sg/sg
3ad037a8c7a9948e p_shotgun-sg p_shotgun/sg
6cfdc8aaae413434 p_welder-p_welder p_welder/p_welder
55ce4d9f6cb4036d marine-noir player/commander/commander/Marine_black_01 player/soldier/soldier/Marine_black_01
d9b2b057fae616dc jetpack player/commander/commander/equip_jetpack player/soldier/soldier/equip_jetpack
790bbdfd0c6ad30f marine-lourd player/heavy/heavy/marine_hvarmor
ab13c8f49db7e555 pshell-bullet pshell/bullet shell/bullet
af9c37d705c06d15 shotshell-shell shotshell/shell
306836670df84d12 mains-vue-gg-hands v_gg/hands v_gr/hands v_gr_hv/hands v_hg/hands v_hmg/hands v_kn/hands v_mg/hands v_mine/hands v_welder/hands
6bab70089440996a mains-vue-gg-hands_arm v_gg/hands_arm v_gr/hands_arm v_hg/hands_arm v_hmg/hands_arm v_kn/hands_arm v_mg/hands_arm v_mine/hands_arm v_welder/hands_arm
dcf6b060aa084c71 mains-vue-gg-hands_black v_gg/hands_black v_gr/hands_black v_gr_hv/hands_black v_hg/hands_black v_hmg/hands_black v_kn/hands_black v_mg/hands_black v_mine/hands_black
176a46ab855a7a21 vue-gg-nade v_gg/nade v_gg_hv/nade w_ammopack/nade
bd4208b7f0b3b826 vue-gg_hv-green_metal v_gg_hv/green_metal v_gg/green_metal
6e2c465132f2421c vue-gg_hv-green_metal_2 v_gg_hv/green_metal_2 v_gg/green_metal_2
bcee8f6ddb14610f vue-gg_hv-hands_heavy1 v_gg_hv/hands_Heavy1 v_gr_hv/hands_Heavy1 v_hg_hv/hands_Heavy1 v_hmg_hv/hands_Heavy1 v_kn_hv/hands_Heavy1 v_mg_hv/hands_Heavy1 v_mine_hv/hands_Heavy1 v_sg_hv/hands_Heavy1 v_welder_hv/hands_Heavy1
d6570d610a37a6bd vue-gg_hv-hands_heavy2 v_gg_hv/hands_Heavy2 v_gr_hv/hands_Heavy2 v_hg_hv/hands_Heavy2 v_hmg_hv/hands_Heavy2 v_kn_hv/hands_Heavy2 v_mg_hv/hands_Heavy2 v_mine_hv/hands_Heavy2 v_sg_hv/hands_Heavy2 v_welder_hv/hands_Heavy2
c58c8fd038aeacd6 vue-gg_hv-metal_dark v_gg_hv/metal_dark v_gg/metal_dark
3a7749cd5517ac31 vue-gr-fuze v_gr/Fuze v_gr_hv/Fuze
21efda7d25fd6dd4 vue-hg_hv-pistol_black_metal2 v_hg_hv/pistol_black_metal2 v_hg/pistol_black_metal2
ae792ae4142cea89 vue-hg_hv-pistol_clip v_hg_hv/pistol_clip v_hg/pistol_clip
0eb15f860de26c05 vue-hg_hv-pistol_green_metal v_hg_hv/pistol_green_metal v_hg/pistol_green_metal
24adb3665c3edd18 vue-hmg_hv-hmg2_black2 v_hmg_hv/hmg2_black2 v_hmg/hmg2_black2
0c70cf3fbf3f5e6f vue-hmg_hv-hmg2_greenmetal v_hmg_hv/hmg2_greenmetal v_hmg/hmg2_greenmetal
3709793e696e9cd2 vue-hmg_hv-hmg2_hmgblack v_hmg_hv/hmg2_hmgblack v_hmg/hmg2_hmgblack
9f0b82a34be71893 vue-kn_hv-blade v_kn_hv/blade v_kn/blade
badbdbce3586ca37 vue-mg_hv-body v_mg_hv/body v_mg/body
6f4e2f35e049945e vue-mg_hv-lmg_black1 v_mg_hv/lmg_black1 v_mg/lmg_black1
a62eaa5abcff6243 vue-mg_hv-lmg_black2 v_mg_hv/lmg_black2 v_mg/lmg_black2
ab79d219ed3e4658 vue-mg_hv-lmg_green v_mg_hv/lmg_green v_mg/lmg_green
918afbe19568a157 vue-mine_hv-view_mine1 v_mine_hv/view_mine1 v_mine/view_mine1
53070a211c9dfb35 vue-mine_hv-view_mine2 v_mine_hv/view_mine2 v_mine/view_mine2
ef0ef0ab539d3509 mains-vue-sg-hands v_sg/hands
25debcb2e812ad82 mains-vue-sg-hands_arm v_sg/hands_arm
ff9a7fd02b00b63b mains-vue-sg-hands_black v_sg/hands_black
fc088f3733aa66b9 vue-sg-shell v_sg/shell v_sg_hv/shell
3d0f3a58e15fa4bc vue-sg-shotgunmap1_rev2 v_sg/shotgunmap1_REV2
d9edb70e6ae5b731 vue-sg_hv-shotgunmap1_rev2 v_sg_hv/shotgunmap1_REV2
6914cd321b66ff0a vue-sg_hv-shotgunmap2_rev2 v_sg_hv/shotgunmap2_REV2 v_sg/shotgunmap2_REV2
b741c412120d4187 vue-welder_hv-weld_grey v_welder_hv/weld_grey v_welder/weld_grey
63efb15b63da2823 vue-welder_hv-welder_green v_welder_hv/welder_green v_welder/welder_green
f8f07a820ada943d w_ammo-ammo_map1 w_ammo/ammo_map1
ef3dad3c13d290e7 w_ammopack-box w_ammopack/Box
e9d6a723d7c88bbb w_ammopack-box2 w_ammopack/Box2
0d050d03ab3d084d w_ammopack-pouch w_ammopack/pouch
4bd8abb6c8811838 w_ammopack-shell w_ammopack/shell
ac0348af87a6092a w_ammopack-shellbox w_ammopack/shellbox
9c1df5d0d63fca15 w_catalyst-stim_01 w_catalyst/stim_01
df26d191fcf9ddfa w_heavy-w_marine_hvarmor w_heavy/w_%marine_hvarmor
0fe5a0550cdcaad2 w_hmg-p_hmg w_hmg/p_hmg
f88356b36ea7ce32 w_jetpack-w_marine_jetpack w_jetpack/w_%marine_jetpack
96e28925a4fcdd55 w_kn-knife w_kn/knife
1c11710fdde9853d w_mg-p_mg w_mg/p_mg
889b087ec40d150a w_welder-p_welder w_welder/p_welder
L
