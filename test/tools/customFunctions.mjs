import sass from 'node-sass';

export default {
    'headings($from: 0, $to: 6)': function (from, to) {
        const f = from.getValue();
        const t = to.getValue();
        const list = new sass.types.List(t - f + 1);

        for (let i = f; i <= t; i++) {
            list.setValue(i - f, new sass.types.String('h' + i));
        }

        return list;
    }
};
