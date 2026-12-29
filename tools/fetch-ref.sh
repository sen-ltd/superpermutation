#!/bin/sh
# Download the published results used by tools/verify.mts (not redistributed here: that repository is AGPL).
set -e
cd "$(dirname "$0")/.."
mkdir -p ref/full/zip
R=https://raw.githubusercontent.com/superpermutators/superperm/master
curl -fsSL $R/superpermutations/5/153-chaffin.txt -o ref/full/153.txt
curl -fsSL $R/superpermutations/6/872-nonstandard.txt -o ref/full/872n.txt
curl -fsSL $R/superpermutations/6/872-treelike-slack2.txt -o ref/full/872s.txt
curl -fsSL $R/ChaffinMethodResults/ChaffinMethodResults.zip -o ref/full/r.zip
curl -fsSL $R/ChaffinMethodResults/ChaffinMethodMaxPerms_5.txt -o ref/full/ChaffinMethodMaxPerms_5.txt
curl -fsSL $R/ChaffinMethodResults/ChaffinMethodMaxPerms_6.txt -o ref/full/ChaffinMethodMaxPerms_6.txt
unzip -q -o ref/full/r.zip -d ref/full/zip
