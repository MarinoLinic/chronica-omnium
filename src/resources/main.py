import json
import pandas as pd
import plotly.express as px
import plotly.graph_objs as go
from plotting import plot_centuries_histogram, timeline_chart, timeline_chart_plotly
from data_manipulation import convert_to_json, time_scales, add_id, add_wiki, add_map, add_img_sizes

input_file = 'World_History.csv'

try:
    df = pd.read_csv(input_file, delimiter=';', encoding='iso-8859-1')
except UnicodeDecodeError:
    df = pd.read_csv(input_file, delimiter=';', encoding='utf-8')

df = time_scales(df)
df = add_id(df)
df = add_wiki(df)
df = add_map(df)
df = add_img_sizes(df)

convert_to_json(df)