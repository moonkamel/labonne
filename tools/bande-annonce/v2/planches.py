"""planche d'un film : une image toutes les x s, avec l'heure. usage : planches.py film sortie pas [t0 t1] [largeur]"""
import subprocess,sys
f,o,p=sys.argv[1:4]; a=float(sys.argv[4]) if len(sys.argv)>4 else 0; b=float(sys.argv[5]) if len(sys.argv)>5 else 999; w=sys.argv[6] if len(sys.argv)>6 else '300'
c=int(1500/int(w)); subprocess.run(['ffmpeg','-loglevel','error','-y','-ss',str(a),'-t',str(b-a),'-i',f,'-vf',f"fps=1/{p}:round=down,scale={w}:-1,drawtext=text='%{{pts\\:flt\\:{a}}}':fontsize=16:fontcolor=yellow:x=4:y=2,tile={c}x{int(200/c)}",'-frames:v','1','-update','1',o]); subprocess.run(['mogrify','-trim',o])
