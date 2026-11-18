cd ~/hymt
until grep -q "^EXIT" run.log; do sleep 15; done
taskkill //F //IM llama-server.exe > /dev/null 2>&1; sleep 5
./llama/llama-server.exe -m mt7.gguf -fit on -c 6144 -np 4 --port 8092 --log-disable > server7.log 2>&1 &
for i in $(seq 1 120); do curl -s http://127.0.0.1:8092/health | grep -q ok && break; sleep 3; done
curl -s http://127.0.0.1:8092/health
PYTHONIOENCODING=utf-8 python pipeline.py fix 8092 >> run.log 2>&1
PYTHONIOENCODING=utf-8 python pipeline.py emit >> run.log 2>&1
echo CHAIN_DONE >> run.log
taskkill //F //IM llama-server.exe > /dev/null 2>&1
