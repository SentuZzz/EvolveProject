from flask import Flask, request, jsonify
from tsp_ga import GeneticTSP

app = Flask(__name__, static_folder="static", static_url_path="")

ga = None

@app.route("/")
def index():
    return app.send_static_file("index.html")

@app.route("/start", methods=["POST"])
def start():
    global ga
    data = request.json
    ga = GeneticTSP(data["points"], data["params"])
    return jsonify(ga.step())

@app.route("/next", methods=["POST"])
def next_step():
    global ga
    if ga is None:
        return jsonify({"error": "GA not started"}), 400
    return jsonify(ga.step())

if __name__ == "__main__":
    app.run(debug=True)
