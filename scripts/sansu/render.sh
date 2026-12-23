#!/bin/bash
# 홈 산수 영상 네 벌을 다시 만든다(약 2분). playwright-core·크로미움·ffmpeg·uv가 필요하다.
set -e
cd "$(dirname "$0")"
uv run -q --with numpy --with scipy --with pillow python prep.py
node render.mjs pc_l 1920 960 0 & node render.mjs pc_d 1920 960 1 & node render.mjs m_l 900 1728 0 & node render.mjs m_d 900 1728 1 & wait
for n in pc_l pc_d m_l m_d; do printf "file raw_%s_0.mkv\nfile raw_%s_1.mkv\nfile raw_%s_2.mkv\n" $n $n $n > $n.txt; ffmpeg -v error -y -f concat -i $n.txt -c copy raw_$n.mkv; ffprobe -v error -count_packets -show_entries stream=nb_read_packets -of csv=p=0 raw_$n.mkv; done
V=../../public/assets/video
T=(-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv); C="scale=out_color_matrix=bt709:out_range=tv,format=yuv420p"
enc(){ ffmpeg -v error -y -i raw_$1.mkv -vf "$C" -an -c:v libx264 -preset slow -crf $3 -profile:v high -aq-mode 3 -aq-strength 1.1 "${T[@]}" -movflags +faststart -threads 5 $V/$2.mp4 &
ffmpeg -v error -y -i raw_$1.mkv -vf "$C" -an -c:v libvpx-vp9 -crf $4 -b:v 0 -deadline good -cpu-used 4 -row-mt 1 -tile-columns 2 -threads 5 -g 240 "${T[@]}" $V/$2.webm &
ffmpeg -v error -y -i raw_$1.mkv -frames:v 1 -q:v 4 $V/$2.jpg & }
enc pc_l sansu-day 25 36; enc pc_d sansu-night 25 36; enc m_l sansu-day-tall 26 37; enc m_d sansu-night-tall 26 37; wait

