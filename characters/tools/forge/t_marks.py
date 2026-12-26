"""몸의 치수를 찍는다: bl.sh tools/forge/t_marks.py"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import hero
print('NOW', hero.body().marks())
